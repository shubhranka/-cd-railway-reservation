import { Sequelize } from 'sequelize';

const env = process.env.NODE_ENV || 'development';

const database = env === 'test' ? process.env.TEST_DB_NAME : process.env.DB_NAME;

const sequelize = new Sequelize(
  database,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    dialect: 'postgres',
    port: process.env.DB_PORT,
    logging: false,
  }
);

export default sequelize;