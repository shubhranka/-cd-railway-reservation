import request from 'supertest';
import app, { populateBerth } from '../src/app.js';
import sequelize from '../src/models/index.js';

beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  await populateBerth();

  // Initially, all tickets should be available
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

describe('Viewing Available Tickets', () => {
  test('Initial availability should show all tickets available', async () => {
    const res = await request(app)
      .get('/api/v1/tickets/available')
      .send();

    expect(res.statusCode).toEqual(200);
    expect(res.body.confirmedAvailable).toEqual(63);
    expect(res.body.racAvailable).toEqual(18);
    expect(res.body.waitingAvailable).toEqual(10);
  });

  test('Availability after booking tickets', async () => {
    // Book 10 confirmed tickets
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `Passenger ${i}`,
          age: 25,
          gender: 'Male',
        });

        expect(res.statusCode).toEqual(201);
    }

    const res = await request(app)
      .get('/api/v1/tickets/available')
      .send();

    expect(res.statusCode).toEqual(200);
    expect(res.body.confirmedAvailable).toEqual(53);
    expect(res.body.racAvailable).toEqual(18);
    expect(res.body.waitingAvailable).toEqual(10);
  });
});