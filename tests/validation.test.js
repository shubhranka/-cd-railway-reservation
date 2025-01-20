import request from 'supertest';
import app from '../src/app.js';
import sequelize from '../src/models/index.js';

beforeAll(async () => {
  await sequelize.sync({ alter: true });
});

afterAll(async () => {
  await sequelize.close();
  app.close();
});

describe('Input Validation', () => {
  test('Booking a ticket with missing fields should fail', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        // Missing name, age, and gender
      });

    expect(res.statusCode).toEqual(400);
    expect(res.body.errors).toBeDefined();
  });

  test('Booking a ticket with invalid age should fail', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'Invalid Age',
        age: -5,
        gender: 'Male',
      });

    expect(res.statusCode).toEqual(400);
    expect(res.body.errors).toBeDefined();
  });

  test('Booking a ticket with invalid gender should fail', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'Invalid Gender',
        age: 25,
        gender: 'Unknown',
      });

    expect(res.statusCode).toEqual(400);
    expect(res.body.errors).toBeDefined();
  });
});