import { DataTypes } from 'sequelize';
import sequelize from './index.js';
import Ticket from './Ticket.js';

const Berth = sequelize.define('Berth', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  berth_type: {
    type: DataTypes.ENUM('LOWER', 'MIDDLE', 'UPPER', 'SIDE LOWER', 'SIDE UPPER'),
    allowNull: false,
  },
  is_available: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'berths',
  timestamps: true,
});

Berth.belongsTo(Ticket, { foreignKey: 'allocated_to' });

export default Berth;