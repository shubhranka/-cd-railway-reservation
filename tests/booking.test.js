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
    for (let i = 0; i < 63; i++) {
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
    expect(res.body.berthType).toEqual('SIDE LOWER');
    expect(res.body.berthNumber).toBeDefined();
  },10000);

  test('RAC berth should accommodate up to 2 passengers', async () => {
    // Assuming confirmed berths are already full from previous test
    for (let i = 0; i < 63; i++) {
      await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `Passenger ${i}`,
          age: 25,
          gender: 'Male',
        });
    }
  
    // Book 18 RAC tickets (since we have 9 RAC berths that hold 2 passengers each)
    for (let i = 0; i < 18; i++) {
      const res = await request(app)
        .post('/api/v1/tickets/book')
        .send({
          name: `RAC Passenger ${i}`,
          age: 30,
          gender: 'Male',
        });
      expect(res.statusCode).toEqual(201);
      expect(res.body.status).toEqual('RAC');
      expect(res.body.berthType).toEqual('SIDE LOWER');
    }
  
    // Check RAC berth allocation
    const racBerths = {};
  
    const res = await request(app)
      .get('/api/v1/tickets/booked')
      .send();
  
    const racTickets = res.body.filter(t => t.status === 'RAC');
  
    racTickets.forEach(ticket => {
      const berthNumber = ticket.berth_number;
      if (racBerths[berthNumber]) {
        racBerths[berthNumber] += 1;
      } else {
        racBerths[berthNumber] = 1;
      }
    });
  
    // Check that no RAC berth has more than 2 passengers
    Object.values(racBerths).forEach(count => {
      expect(count).toBeLessThanOrEqual(2);
    });
  },100000);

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

  test('Booking a ticket with a child under 5', async () => {
    const res = await request(app)
      .post('/api/v1/tickets/book')
      .send({
        name: 'Parent Passenger',
        age: 30,
        gender: 'Female',
        hasChild: true,
        childDetails: [
          {
            name: 'Child Passenger',
            age: 3,
            gender: 'Male',
          },
        ],
      });
  
    expect(res.statusCode).toEqual(201);
    expect(res.body.ticketId).toBeDefined();
    expect(res.body.status).toBeDefined();
    expect(res.body.childTickets).toBeDefined();
    expect(res.body.childTickets.length).toEqual(1);
    expect(res.body.childTickets[0].name).toEqual('Child Passenger');
    expect(res.body.childTickets[0].age).toEqual(3);
    expect(res.body.childTickets[0].gender).toEqual('Male');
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