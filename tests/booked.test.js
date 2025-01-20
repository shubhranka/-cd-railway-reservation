import request from 'supertest';
import app, { populateBerth } from '../src/app.js';
import sequelize from '../src/models/index.js';

beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({alter: true});
  await populateBerth();

  // Book some tickets
  for (let i = 0; i < 5; i++) {
    await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: `Passenger ${i}`,
        age: 25 + i,
        gender: 'Male',
      });
  }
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

describe('Viewing Booked Tickets', () => {
  test('Get all booked tickets', async () => {
    const res = await request(app)
      .get('/api/v1/tickets/booked')
      .send();
    expect(res.statusCode).toEqual(200);
    expect(res.body.length).toBeGreaterThanOrEqual(5);
    res.body.forEach(ticket => {
      expect(ticket.Passenger).toBeDefined();
      expect(ticket.Passenger.name).toBeDefined();
    });
  });
});