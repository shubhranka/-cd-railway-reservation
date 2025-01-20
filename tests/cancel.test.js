import request from 'supertest';
import app, { populateBerth } from '../src/app.js';
import sequelize from '../src/models/index.js';

let confirmedTicketId;
let racTicketId;
let waitingTicketId;

beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  await populateBerth();

  // Book a confirmed ticket
  const confirmedRes = await request(app)
    .post('/api/v1/tickets/book')
    .send({
      name: 'Confirmed Passenger',
      age: 30,
      gender: 'Male',
    });
  confirmedTicketId = confirmedRes.body.ticketId;

  // Fill confirmed berths
  for (let i = 0; i < 62; i++) {
    await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: `Passenger ${i}`,
        age: 25,
        gender: 'Male',
      });
  }

  // Book a RAC ticket
  const racRes = await request(app)
    .post('/api/v1/tickets/book')
    .send({
      name: 'RAC Passenger',
      age: 40,
      gender: 'Male',
    });
  racTicketId = racRes.body.ticketId;

  // Fill RAC tickets
  for (let i = 0; i < 17; i++) {
    await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: `RAC Passenger ${i}`,
        age: 30,
        gender: 'Male',
      });
  }

  // Book a waiting ticket
  const waitingRes = await request(app)
    .post('/api/v1/tickets/book')
    .send({
      name: 'Waiting Passenger',
      age: 35,
      gender: 'Male',
    });
  waitingTicketId = waitingRes.body.ticketId;
}, 10000);

afterAll(async () => {
  try
{
  // await sequelize.models.Passenger.destroy({ truncate: true, cascade: true });
  // await sequelize.models.Ticket.destroy({ truncate: true, cascade: true });
  // await sequelize.models.Berth.destroy({ truncate: true, cascade: true });
  await sequelize.models.Berth.destroy({ truncate: {cascade: true}})
  await sequelize.models.Ticket.destroy({ truncate: {cascade: true}})
  await sequelize.models.Passenger.destroy({ truncate: {cascade: true}})
  await sequelize.close();
  app.close();
} catch(ee){}
});

describe('Ticket Cancellation', () => {
  test('Canceling a confirmed ticket promotes RAC to confirmed', async () => {
    const cancelRes = await request(app)
      .post(`/api/v1/tickets/cancel/${confirmedTicketId}`)
      .send();
    expect(cancelRes.statusCode).toEqual(200);
    expect(cancelRes.body.message).toEqual('Ticket cancelled successfully.');

    // Check if RAC ticket is promoted
    const res = await request(app)
      .get('/api/v1/tickets/booked')
      .send();

    const updatedRacTicket = res.body.find(t => t.id === racTicketId);
    expect(updatedRacTicket.status).toEqual('CONFIRMED');
    expect(updatedRacTicket.berth_type).toBeDefined();
    expect(updatedRacTicket.berth_number).toBeDefined();
  });

  test('Canceling RAC ticket promotes waiting to RAC', async () => {
    const cancelRes = await request(app)
      .post(`/api/v1/tickets/cancel/${racTicketId}`)
      .send();

    expect(cancelRes.statusCode).toEqual(200);
    expect(cancelRes.body.message).toEqual('Ticket cancelled successfully.');

    // Check if waiting ticket is promoted to RAC
    const res = await request(app)
      .get('/api/v1/tickets/booked')
      .send();

    const updatedWaitingTicket = res.body.find(t => t.id === waitingTicketId);

    expect(updatedWaitingTicket.status).toEqual('RAC');
  });

  test('Canceling a non-existent ticket should fail', async () => {
    const cancelRes = await request(app)
      .post('/api/v1/tickets/cancel/invalid-ticket-id')
      .send();

    expect(cancelRes.statusCode).toEqual(400);
  });
});