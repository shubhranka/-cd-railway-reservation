import { DataTypes } from 'sequelize';
import sequelize from './index.js';
import Passenger from './Passenger.js';

const Ticket = sequelize.define('Ticket', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },
  status: {
    type: DataTypes.ENUM('CONFIRMED', 'RAC', 'WAITING', 'CHILD'),
    allowNull: false,
  },
  berth_type: {
    type: DataTypes.ENUM('LOWER', 'MIDDLE', 'UPPER', 'SIDE LOWER', 'SIDE UPPER'),
    allowNull: true,
  },
  berth_number: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  }
}, {
  tableName: 'tickets',
  timestamps: true,
});

Ticket.belongsTo(Passenger, { foreignKey: 'passenger_id' });

export default Ticket;