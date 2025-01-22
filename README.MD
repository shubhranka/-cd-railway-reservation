# Railway Ticket Reservation API

This is a RESTful API for managing railway ticket reservations. It allows users to book tickets, cancel them, view booked tickets, and check available tickets. The system handles confirmed berths, RAC (Reservation Against Cancellation), and waiting lists, applying specific business logic and constraints.

## Table of Contents

- [Features](#features)
- [Technologies Used](#technologies-used)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Usage Examples](#usage-examples)
- [Testing](#testing)
- [Dockerization](#dockerization)
- [Architecture Diagrams](#architecture-diagrams)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Book a Ticket**: Allows users to book railway tickets with automated berth allocation based on priority rules.
- **Cancel a Ticket**: Enables users to cancel booked tickets, with automatic promotion of RAC and waiting list passengers.
- **View Booked Tickets**: Retrieves a list of all booked tickets, including passenger details.
- **Check Available Tickets**: Provides information on available confirmed berths, RAC slots, and waiting list slots.
- **Business Logic Constraints**:
  - 63 confirmed berths total.
  - 9 RAC berths accommodating 18 RAC passengers (2 per berth).
  - Maximum 10 waiting list tickets.
  - Priority allocation for seniors (60+) and ladies with children.
  - Children under 5 do not get a berth but their details are stored.

## Technologies Used

- **Node.js**: JavaScript runtime environment.
- **Express**: Web framework for building the API.
- **Sequelize**: Promise-based ORM for database interactions.
- **PostgreSQL**: Relational database management system.
- **Jest**: Testing framework for unit and integration tests.
- **Docker**: Containerization platform.
- **Docker Compose**: Tool for defining and running multi-container Docker applications.

## Project Structure

```
railway-reservation/
├── init-db/
│   └── create-multiple-postgresql-databases.sh
├── src/
│   ├── controllers/
│   │   └── ticketController.js
│   ├── middleware/
│   │   └── validate.js
│   ├── models/
│   │   ├── index.js
│   │   ├── Passenger.js
│   │   ├── Ticket.js
│   │   └── Berth.js
│   ├── routes/
│   │   └── index.js
│   ├── services/
│   │   └── ticketService.js
│   ├── utils/
│   ├── app.js
│   └── config.js
├── tests/
│   ├── booking.test.js
│   ├── cancel.test.js
│   ├── cancellation_flow.test.js
│   ├── validation.test.js
│   ├── concurrency.test.js
│   └── ...
├── .env
├── .eslintrc.js
├── Dockerfile
├── docker-compose.yml
├── jest.config.js
├── package.json
└── README.md
```

## Prerequisites

- **Node.js**: Ensure you have Node.js installed (version 14 or above recommended).
- **Docker**: Required to run the application in a containerized environment.
- **Docker Compose**: To orchestrate the multi-container setup.
- **PostgreSQL Client**: Optional, for database administration.

## Installation

1. **Clone the Repository**

   ```bash
   git clone https://github.com/shubhranka/railway-reservation.git
   cd railway-reservation
   ```

2. **Install Dependencies**

   ```bash
   npm install
   ```

## Environment Variables

Create a `.env` file in the root directory with the following content:

```dotenv
# Application Port
PORT=3000

# Database Configuration
DB_HOST=db
DB_USER=postgres
DB_PASSWORD=mysecretpassword
DB_NAME=railway_reservation
DB_PORT=5432

# Test Database Name
TEST_DB_NAME=railway_reservation_test

# Node Environment
NODE_ENV=development
```

## Running the Application

### Using Docker Compose

1. **Build and Run the Containers**

   ```bash
   docker-compose up --build
   ```

2. **Access the API**

   The API server will be running at `http://localhost:3000`.

### Without Docker (Local Machine)

1. **Ensure PostgreSQL is Running**

   Install PostgreSQL and create the required databases (`railway_reservation` and `railway_reservation_test`).

2. **Update Database Configuration**

   Update the `.env` file with your local database credentials.

3. **Run the Application**

   ```bash
   npm start
   ```

## API Endpoints

### Booking a Ticket

- **URL**: `/api/v1/tickets/book`
- **Method**: `POST`
- **Headers**: `Content-Type: application/json`
- **Body Parameters**:

  ```json
  {
    "name": "John Doe",
    "age": 30,
    "gender": "Male",
    "hasChild": true,
    "childDetails": [
      {
        "name": "Child One",
        "age": 4,
        "gender": "Female"
      }
    ]
  }
  ```

### Canceling a Ticket

- **URL**: `/api/v1/tickets/cancel/:ticketId`
- **Method**: `POST`

### Viewing Booked Tickets

- **URL**: `/api/v1/tickets/booked`
- **Method**: `GET`

### Checking Available Tickets

- **URL**: `/api/v1/tickets/available`
- **Method**: `GET`

## Usage Examples

### Booking a Ticket

#### Example 1: Booking a Confirmed Ticket

```bash
curl -X POST http://localhost:3000/api/v1/tickets/book \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice Smith",
    "age": 30,
    "gender": "Female"
  }'
```

#### Example 2: Booking a Ticket with Child Passenger

```bash
curl -X POST http://localhost:3000/api/v1/tickets/book \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Robert Johnson",
    "age": 35,
    "gender": "Male",
    "hasChild": true,
    "childDetails": [
      {
        "name": "Emma Johnson",
        "age": 2,
        "gender": "Female"
      }
    ]
  }'
```

#### Example 3: Booking a Ticket for a Senior Citizen (Priority for Lower Berth)

```bash
curl -X POST http://localhost:3000/api/v1/tickets/book \
  -H "Content-Type: application/json" \
  -d '{
    "name": "William Brown",
    "age": 65,
    "gender": "Male"
  }'
```

#### Example 4: Booking a Ticket When Confirmed Seats Are Full (RAC Booking)

```bash
curl -X POST http://localhost:3000/api/v1/tickets/book \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Michael Wilson",
    "age": 28,
    "gender": "Male"
  }'
```

*(Before running this, ensure that confirmed berths are full by booking 63 tickets.)*

#### Example 5: Booking a Ticket When RAC and Waiting List Are Full

```bash
curl -X POST http://localhost:3000/api/v1/tickets/book \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jennifer Davis",
    "age": 32,
    "gender": "Female"
  }'
```

*(Before running this, ensure that confirmed berths, RAC slots, and waiting list are full.)*

### Canceling a Ticket

#### Example 1: Canceling a Confirmed Ticket

```bash
curl -X POST http://localhost:3000/api/v1/tickets/cancel/{ticketId}
```

*(Replace `{ticketId}` with the actual ticket ID received during booking.)*

#### Example 2: Canceling a RAC Ticket

```bash
curl -X POST http://localhost:3000/api/v1/tickets/cancel/{racTicketId}
```

*(Replace `{racTicketId}` with the ticket ID of a RAC ticket.)*

### Viewing Booked Tickets

```bash
curl http://localhost:3000/api/v1/tickets/booked
```

### Checking Available Tickets

```bash
curl http://localhost:3000/api/v1/tickets/available
```

### Checking Available Tickets with Detailed Output

You can use `jq` to format the JSON output:

```bash
curl http://localhost:3000/api/v1/tickets/available | jq
```

## Testing

### Running Tests

To run the test suite, execute:

```bash
npm test
```

### Test Cases

- **Booking Tickets**: Tests for booking confirmed, RAC, and waiting list tickets under various scenarios, including priority allocations.
- **Cancellation Logic**: Tests for canceling tickets and verifying the promotion of RAC and waiting list passengers.
- **Input Validation**: Ensures that invalid input data is correctly handled with appropriate error messages.
- **Concurrency Handling**: Simulates concurrent booking requests to test for race conditions.
- **Child Passengers**: Tests for booking tickets with child passengers under 5 years old.

## Dockerization

The application is containerized using Docker and orchestrated with Docker Compose.

### Building and Running with Docker Compose

```bash
docker-compose up --build
```

### Stopping the Containers

```bash
docker-compose down
```