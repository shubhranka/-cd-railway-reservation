import sequelize from '../models/index.js';
import Passenger from '../models/Passenger.js';
import Ticket from '../models/Ticket.js';
import Berth from '../models/Berth.js';
import { Op } from 'sequelize';

export async function bookTicket(data) {
  const transaction = await sequelize.transaction();
  try {
    // Validate input
    if (!data.name || !data.age || !data.gender) {
      throw new Error('Name, age, and gender are required.');
    }

    // Passenger.create passenger
    const passenger = await Passenger.create({
      name: data.name,
      age: data.age,
      gender: data.gender,
      is_child: data.age < 5,
      hasChild: data.hasChild || false,
    }, { transaction });

    let status = 'WAITING';
    let berthType = null;
    let berthNumber = null;
    let berth;

    // Check availability
    const confirmedCount = await Ticket.count({ where: { status: 'CONFIRMED' }, transaction });
    const racCount = await Ticket.count({ where: { status: 'RAC' }, transaction });
    const waitingCount = await Ticket.count({ where: { status: 'WAITING' }, transaction });

    if (confirmedCount < 63) {
      status = 'CONFIRMED';
      // Allocate berth
      berth = await allocateBerth(passenger, transaction);
      berthType = berth.berth_type;
      berthNumber = berth.id;
    } else if (racCount < 18) {
      status = 'RAC';
      // No berth allocation, but might need to allocate side-lower slot
      berth = await allocateBerth(passenger, transaction, true);
      berthType = berth.berth_type;
      berthNumber = berth.id;
    } else if (waitingCount < 10) {
      status = 'WAITING';
    } else {
      throw new Error('No tickets available.');
    }

    // Passenger.create ticket
    const ticket = await Ticket.create({
      passenger_id: passenger.id,
      status: status,
      berth_type: berthType,
      berth_number: berthNumber,
    }, { transaction });

    // if (berth)
    //   await berthNumber.update({ allocated_to: ticket.id }, { transaction });

    // Handle child passengers
    let childTickets = [];
    if (data.hasChild && Array.isArray(data.childDetails)) {
      for (const child of data.childDetails) {
        const { name: childName, age: childAge, gender: childGender } = child;
        if (!childName || childAge == null || !childGender) {
          throw new Error('Child name, age, and gender are required.');
        }
        if (childAge >= 5) {
          throw new Error('Child age must be under 5.');
        }

        // Create child passenger record linked to the parent
        const childPassenger = await Passenger.create({
          name: childName,
          age: childAge,
          gender: childGender,
          is_child: true,
          parent_id: passenger.id,
        }, { transaction });

        // Create ticket for the child passenger without berth allocation
        const childTicket = await Ticket.create({
          passenger_id: childPassenger.id,
          status: 'CHILD', // Custom status indicating no berth allocation
          berth_type: null,
          berth_number: null,
        }, { transaction });

        childTickets.push({
          ticketId: childTicket.id,
          passengerId: childPassenger.id,
          name: childPassenger.name,
          age: childPassenger.age,
          gender: childPassenger.gender,
        });
      }
    } else if (data.hasChild) {
      throw new Error('Child details are required when hasChild is true. Please provide child details array');
    }

    await transaction.commit();

    return {
      ticketId: ticket.id,
      status: ticket.status,
      berthType: ticket.berth_type,
      berthNumber: ticket.berth_number,
      childTickets
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

async function allocateBerth(passenger, transaction, isRAC = false) {
  let berth = null;

  if (isRAC) {
    // Allocate RAC berth (Side Lower with available RAC slot)
    berth = await Berth.findOne({
      where: {
        berth_type: 'SIDE LOWER',
        rac_berth: true,
        rac_status: { [Op.lt]: 2 }, // Less than 2 RAC passengers
      },
      order: [['id', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!berth) {
      throw new Error('No RAC berths available.');
    }

    // Increase RAC occupancy
    await berth.increment('rac_status', { by: 1, transaction });

    return berth;
  } else {
    // Confirmed berth allocation
    // Existing logic for allocating confirmed berths based on priorities

    // Priority for lower berths
    if (passenger.age >= 60) {
      // Try to allocate a lower berth
      berth = await Berth.findOne({
        where: { is_available: true, berth_type: 'LOWER' },
        order: [['id', 'ASC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!berth && passenger.gender === 'Female' && passenger.hasChild) {
      // Try to allocate a lower berth
      berth = await Berth.findOne({
        where: { is_available: true, berth_type: 'LOWER' },
        order: [['id', 'ASC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    // Fallback to any available berth
    if (!berth) {
      berth = await Berth.findOne({
        where: { is_available: true,rac_berth: false },
        order: [['id', 'ASC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }

    if (!berth) {
      throw new Error('No berths available.');
    }

    // Mark berth as allocated
    await berth.update({ is_available: false }, { transaction });

    return berth;
  }
}

export async function cancelTicket(ticketId) {
  const transaction = await sequelize.transaction();
  try {
    const ticket = await Ticket.findByPk(ticketId, { transaction });

    if (!ticket) {
      throw new Error('Ticket not found.');
    }

    if (ticket.status === 'CONFIRMED') {
      // Free the berth
      if (ticket.berth_number) {
        const berth = await Berth.findByPk(ticket.berth_number, { transaction, lock: transaction.LOCK.UPDATE });
        await berth.update({ is_available: true }, { transaction });
      }
    } else if (ticket.status === 'RAC') {
      // Decrement rac_status for the allocated berth
      if (ticket.berth_number) {
        const berth = await Berth.findByPk(ticket.berth_number, { transaction, lock: transaction.LOCK.UPDATE });
        await berth.decrement('rac_status', { by: 1, transaction });
      }
    }

    // Delete ticket
    await ticket.destroy({ transaction });

    // Update allocations
    await updateAllocations(transaction);

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

async function updateAllocations(transaction) {
  // Move RAC to confirmed if possible
  const confirmedCount = await Ticket.count({ where: { status: 'CONFIRMED' }, transaction });
  if (confirmedCount < 63) {
    const racTicket = await Ticket.findOne({ where: { status: 'RAC' }, order: [['created_at', 'ASC']], transaction });
    if (racTicket) {
      // Free up RAC berth
      if (racTicket.berth_number) {
        const racBerth = await Berth.findByPk(racTicket.berth_number, { transaction, lock: transaction.LOCK.UPDATE });
        await racBerth.decrement('rac_status', { by: 1, transaction });
      }

      // Allocate confirmed berth
      const passenger = await Passenger.findByPk(racTicket.passenger_id, { transaction });
      const berth = await allocateBerth(passenger, transaction);
      await racTicket.update({ status: 'CONFIRMED', berth_type: berth.berth_type, berth_number: berth.id }, { transaction });
    }
  }

  // Move waiting to RAC if possible
  const racCount = await Ticket.count({ where: { status: 'RAC' }, transaction });
  if (racCount < 18) {
    const waitingTicket = await Ticket.findOne({ where: { status: 'WAITING' }, order: [['created_at', 'ASC']], transaction });
    if (waitingTicket) {
      // Allocate RAC berth
      const passenger = await Passenger.findByPk(waitingTicket.passenger_id, { transaction });
      const berth = await allocateBerth(passenger, transaction, true);
      await waitingTicket.update({ status: 'RAC', berth_type: berth.berth_type, berth_number: berth.id }, { transaction });
    }
  }
}

export async function getBookedTickets() {
  const tickets = await Ticket.findAll({
    where: {},
    include: [{ model: Passenger }],
  });

  return tickets;
}

export async function getAvailableTickets() {
  const confirmedCount = await Ticket.count({ where: { status: 'CONFIRMED' } });
  const racCount = await Ticket.count({ where: { status: 'RAC' } });
  const waitingCount = await Ticket.count({ where: { status: 'WAITING' } });

  return {
    confirmedAvailable: 63 - confirmedCount,
    racAvailable: 18 - racCount,
    waitingAvailable: 10 - waitingCount,
  };
}