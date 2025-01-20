import { DataTypes } from 'sequelize';
import { define } from './index';
import Passenger from './Passenger';

const Ticket = define('Ticket', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },
  status: {
    type: DataTypes.ENUM('CONFIRMED', 'RAC', 'WAITING'),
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
}, {
  tableName: 'tickets',
  timestamps: true,
});

Ticket.belongsTo(Passenger, { foreignKey: 'passenger_id' });

export default Ticket;