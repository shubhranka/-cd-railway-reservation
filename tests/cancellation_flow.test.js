// tests/cancellation_flow.test.js

import request from 'supertest';
import app, { populateBerth } from '../src/app.js';
import sequelize from '../src/models/index.js';

beforeAll(async () => {
    await sequelize.authenticate();
    await sequelize.sync({ alter: true });
    await populateBerth();
});

afterAll(async () => {
    await sequelize.models.Berth.destroy({ truncate: {cascade: true}})
    await sequelize.models.Ticket.destroy({ truncate: {cascade: true}})
    await sequelize.models.Passenger.destroy({ truncate: {cascade: true}})
    await sequelize.close();
    app.close();
});

describe('Cancellation Flow Tests', () => {
  let confirmedTicketId;
  let racTicketId;
  let waitingTicketId;

  beforeAll(async () => {
    // Filling up confirmed tickets
    for (let i = 0; i < 63; i++) {
      const res = await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `Confirmed Passenger ${i + 1}`,
          age: 30,
          gender: 'Male',
        });
      if (i === 0) {
        confirmedTicketId = res.body.ticketId;
      }
    }

    // Filling up RAC tickets
    for (let i = 0; i < 18; i++) {
      const res = await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `RAC Passenger ${i + 1}`,
          age: 30,
          gender: 'Male',
        });
      if (i === 0) {
        racTicketId = res.body.ticketId;
      }
    }

    // Filling up WAITING tickets
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `Waiting Passenger ${i + 1}`,
          age: 30,
          gender: 'Male',
        });
      if (i === 0) {
        waitingTicketId = res.body.ticketId;
      }
    }
  },20000);

  test('Canceling a CONFIRMED ticket should promote RAC to CONFIRMED and WAITING to RAC', async () => {
    // Cancel the first confirmed ticket
    const cancelRes = await request(app)
      .post(`/api/v1/tickets/cancel/${confirmedTicketId}`)
      .send();

    expect(cancelRes.statusCode).toEqual(200);
    expect(cancelRes.body.message).toEqual('Ticket cancelled successfully.');

    // Verify that the first RAC ticket is promoted to CONFIRMED
    const ticketsRes1 = await request(app)
      .get('/api/v1/tickets/booked')
      .send();

    const promotedConfirmedTicket = ticketsRes1.body.find(
      (ticket) => ticket.id === racTicketId
    );

    console.log(promotedConfirmedTicket);

    expect(promotedConfirmedTicket).toBeDefined();
    expect(promotedConfirmedTicket.status).toEqual('CONFIRMED');
    expect(promotedConfirmedTicket.berth_number).toBeDefined();
    expect(promotedConfirmedTicket.berth_type).not.toEqual('SIDE LOWER');

    // Verify that the first WAITING ticket is promoted to RAC
    const promotedRACTicket = ticketsRes1.body.find(
      (ticket) => ticket.id === waitingTicketId
    );

    expect(promotedRACTicket).toBeDefined();
    expect(promotedRACTicket.status).toEqual('RAC');
    expect(promotedRACTicket.berth_number).toBeDefined();
    expect(promotedRACTicket.berth_type).toEqual('SIDE LOWER');

    // Verify that the RAC berth occupancy is updated
    const racBerths = {};
    ticketsRes1.body
      .filter((ticket) => ticket.status === 'RAC')
      .forEach((ticket) => {
        racBerths[ticket.berth_number] = (racBerths[ticket.berth_number] || 0) + 1;
      });

    Object.values(racBerths).forEach((count) => {
      expect(count).toBeLessThanOrEqual(2);
    });
  },20000);

  test('Canceling a RAC ticket should promote WAITING to RAC', async () => {
    // Cancel the first RAC ticket (which was originally the second RAC ticket)
    const racTicketsAfterPromotion = await request(app)
      .get('/api/v1/tickets/booked')
      .send();

    const remainingRACTickets = racTicketsAfterPromotion.body.filter(
      (ticket) => ticket.status === 'RAC'
    );

    const racTicketToCancel = remainingRACTickets[0].id;

    const cancelRacRes = await request(app)
      .post(`/api/v1/tickets/cancel/${racTicketToCancel}`)
      .send();

    expect(cancelRacRes.statusCode).toEqual(200);
    expect(cancelRacRes.body.message).toEqual('Ticket cancelled successfully.');

    // Verify that the next WAITING ticket is promoted to RAC
    const ticketsRes2 = await request(app)
      .get('/api/v1/tickets/booked')
      .send();

    const remainingWaitingTickets = ticketsRes2.body.filter(
      (ticket) => ticket.status === 'WAITING'
    );

    const newlyPromotedRACTicket = ticketsRes2.body.find(
      (ticket) => ticket.status === 'RAC' && !remainingRACTickets.some((t) => t.id === ticket.id)
    );

    expect(newlyPromotedRACTicket).toBeDefined();
    expect(newlyPromotedRACTicket.berth_number).toBeDefined();
    expect(newlyPromotedRACTicket.berth_type).toEqual('SIDE LOWER');

    // Verify that the RAC berth occupancy is updated
    const racBerths = {};
    ticketsRes2.body
      .filter((ticket) => ticket.status === 'RAC')
      .forEach((ticket) => {
        racBerths[ticket.berth_number] = (racBerths[ticket.berth_number] || 0) + 1;
      });

    Object.values(racBerths).forEach((count) => {
      expect(count).toBeLessThanOrEqual(2);
    });
  },20000);
});