import { transaction as _transaction } from '../models/index.js';
import Passenger, { create, findByPk } from '../models/Passenger.js';
import { count, create as _create, findByPk as _findByPk, findOne, findAll } from '../models/Ticket.js';
import { findOne as _findOne, findByPk as __findByPk } from '../models/Berth.js';

export async function bookTicket(data) {
  const transaction = await _transaction();
  try {
    // Validate input
    if (!data.name || !data.age || !data.gender) {
      throw new Error('Name, age, and gender are required.');
    }

    // Create passenger
    const passenger = await create({
      name: data.name,
      age: data.age,
      gender: data.gender,
      is_child: data.age < 5,
    }, { transaction });

    let status = 'WAITING';
    let berthType = null;
    let berthNumber = null;

    // Check availability
    const confirmedCount = await count({ where: { status: 'CONFIRMED' }, transaction });
    const racCount = await count({ where: { status: 'RAC' }, transaction });
    const waitingCount = await count({ where: { status: 'WAITING' }, transaction });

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

    // Create ticket
    const ticket = await _create({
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
    berth = await _findOne({
      where: { is_available: true, berth_type: 'LOWER' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  if (!berth && passenger.gender === 'Female' && passenger.hasChild) {
    // Try to allocate a lower berth
    berth = await _findOne({
      where: { is_available: true, berth_type: 'LOWER' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  // Fallback to any available berth
  if (!berth) {
    berth = await _findOne({
      where: { is_available: true },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  if (!berth) {
    throw new Error('No berths available.');
  }

  // Mark berth as allocated
  await berth.update({ is_available: false, allocated_to: passenger.id }, { transaction });

  return berth;
}

export async function cancelTicket(ticketId) {
  const transaction = await _transaction();
  try {
    const ticket = await _findByPk(ticketId, { transaction });

    if (!ticket) {
      throw new Error('Ticket not found.');
    }

    if (ticket.status === 'CONFIRMED') {
      // Free the berth
      if (ticket.berth_number) {
        const berth = await __findByPk(ticket.berth_number, { transaction, lock: transaction.LOCK.UPDATE });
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
  const confirmedCount = await count({ where: { status: 'CONFIRMED' }, transaction });
  if (confirmedCount < 63) {
    const racTicket = await findOne({ where: { status: 'RAC' }, order: [['created_at', 'ASC']], transaction });
    if (racTicket) {
      // Allocate berth
      const passenger = await findByPk(racTicket.passenger_id, { transaction });
      const berth = await allocateBerth(passenger, transaction);
      await racTicket.update({ status: 'CONFIRMED', berth_type: berth.berth_type, berth_number: berth.id }, { transaction });
    }
  }

  // Move waiting to RAC if possible
  const racCount = await count({ where: { status: 'RAC' }, transaction });
  if (racCount < 18) {
    const waitingTicket = await findOne({ where: { status: 'WAITING' }, order: [['created_at', 'ASC']], transaction });
    if (waitingTicket) {
      await waitingTicket.update({ status: 'RAC' }, { transaction });
    }
  }
}

export async function getBookedTickets() {
  const tickets = await findAll({
    where: {},
    include: [{ model: Passenger }],
  });

  return tickets;
}

export async function getAvailableTickets() {
  const confirmedCount = await count({ where: { status: 'CONFIRMED' } });
  const racCount = await count({ where: { status: 'RAC' } });
  const waitingCount = await count({ where: { status: 'WAITING' } });

  return {
    confirmedAvailable: 63 - confirmedCount,
    racAvailable: 18 - racCount,
    waitingAvailable: 10 - waitingCount,
  };
}