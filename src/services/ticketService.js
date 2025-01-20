import sequelize from '../models/index.js';
import Passenger from '../models/Passenger.js';
import Ticket from '../models/Ticket.js';
import Berth from '../models/Berth.js';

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
    }, { transaction });

    let status = 'WAITING';
    let berthType = null;
    let berthNumber = null;

    // Check availability
    const confirmedCount = await Ticket.count({ where: { status: 'CONFIRMED' }, transaction });
    const racCount = await Ticket.count({ where: { status: 'RAC' }, transaction });
    const waitingCount = await Ticket.count({ where: { status: 'WAITING' }, transaction });

    if (confirmedCount < 63) {
      status = 'CONFIRMED';
      // Allocate berth
      const berth = await allocateBerth(passenger, transaction);
      berthType = berth.berth_type;
      berthNumber = berth.id;
    } else if (racCount < 18) {
      status = 'RAC';
      // No berth allocation, but might need to allocate side-lower slot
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

    await transaction.commit();

    return {
      ticketId: ticket.id,
      status: ticket.status,
      berthType: ticket.berth_type,
      berthNumber: ticket.berth_number,
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

async function allocateBerth(passenger, transaction) {
  // Logic to allocate berth based on priority
  let berth = null;

  // Priority for lower berths
  if (passenger.age >= 60) {
    // Try to allocate a lower berth
    berth = await Berth.findOne({
      where: { is_available: true, berth_type: 'LOWER' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  if (!berth && passenger.gender === 'Female' && passenger.hasChild) {
    // Try to allocate a lower berth
    berth = await Berth.findOne({
      where: { is_available: true, berth_type: 'LOWER' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  // Fallback to any available berth
  if (!berth) {
    berth = await Berth.findOne({
      where: { is_available: true },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  if (!berth) {
    throw new Error('No berths available.');
  }

  // Mark berth as allocated
  await berth.update({ is_available: false}, { transaction });

  return berth;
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
        await berth.update({ is_available: true, allocated_to: null }, { transaction });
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
      // Allocate berth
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
      await waitingTicket.update({ status: 'RAC' }, { transaction });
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