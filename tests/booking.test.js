import request from 'supertest';
import app, { populateBerth } from '../src/app.js';
import sequelize from '../src/models/index.js';

beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  await populateBerth();
});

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

describe('Ticket Booking', () => {
  test('Booking a confirmed ticket when seats are available', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'John Doe',
        age: 30,
        gender: 'Male',
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body.status).toEqual('CONFIRMED');
    expect(res.body.berthType).toBeDefined();
    expect(res.body.berthNumber).toBeDefined();
  });

  test('Passenger aged 60+ should get lower berth if available', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'Elderly Person',
        age: 65,
        gender: 'Male',
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body.status).toEqual('CONFIRMED');
    expect(res.body.berthType).toEqual('LOWER');
    expect(res.body.berthNumber).toBeDefined();
  });

  test('Booking a RAC ticket when confirmed seats are full', async () => {
    // First, fill up confirmed tickets
    for (let i = 0; i < 61; i++) {
      await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `Passenger ${i}`,
          age: 25,
          gender: 'Male',
        });
    }

    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'RAC Passenger',
        age: 40,
        gender: 'Male',
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body.status).toEqual('RAC');
    expect(res.body.berthType).toBeNull();
    expect(res.body.berthNumber).toBeNull();
  });

  test('Booking a waiting ticket when RAC is full', async () => {
    // First, fill up RAC tickets
    for (let i = 0; i < 17; i++) {
      await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `RAC Passenger ${i}`,
          age: 30,
          gender: 'Male',
        });
    }

    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'Waiting Passenger',
        age: 35,
        gender: 'Male',
      });

    expect(res.statusCode).toEqual(201);
    expect(res.body.status).toEqual('WAITING');
    expect(res.body.berthType).toBeNull();
    expect(res.body.berthNumber).toBeNull();
  });

  test('Booking a ticket for a child under 5', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'Parent',
        age: 28,
        gender: 'Female',
        hasChild: true,
        childDetails: [
          {
            name: 'Child',
            age: 4,
            gender: 'Male',
          },
        ],
      });
    expect(res.statusCode).toEqual(201);
    expect(res.body.status).toEqual('WAITING'); // Should be waiting since all tickets are full
  });

  test('Booking a ticket when all tickets are full should fail', async () => {
    // First, fill up waiting list
    for (let i = 0; i < 8; i++) {
      await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `Waiting Passenger ${i}`,
          age: 30,
          gender: 'Male',
        });
    }

    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'No Seat Passenger',
        age: 30,
        gender: 'Male',
      });

    expect(res.statusCode).toEqual(400);
    expect(res.body.error).toEqual('No tickets available.');
  });
});