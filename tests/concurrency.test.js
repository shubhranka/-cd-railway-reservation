import request from 'supertest';
import app, { populateBerth } from '../src/app.js';
import sequelize from '../src/models/index.js';

beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  await populateBerth();

  // Book 62 confirmed tickets, leaving only one confirmed berth
  for (let i = 0; i < 62; i++) {
    await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: `Passenger ${i}`,
        age: 25,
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

describe('Concurrency Handling', () => {
  test('Simultaneous booking for the last confirmed berth', async () => {
    const bookingPromises = [];
    for (let i = 0; i < 5; i++) {
      bookingPromises.push(
        request(app)
          .post('/api/v1/tickets/book')
          .send({
            name: `Concurrent Passenger ${i}`,
            age: 30,
            gender: 'Male',
          })
      );
    }

    const results = await Promise.all(bookingPromises);

    const confirmedBookings = results.filter(res => res.body.status && res.body.status === 'CONFIRMED');
    const racBookings = results.filter(res => res.body.status === 'RAC');

    // Only one booking should be CONFIRMED, others should be RAC
    expect(confirmedBookings.length).toEqual(1);
    expect(racBookings.length).toEqual(4);
  });
});