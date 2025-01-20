import { DataTypes } from 'sequelize';
import { define } from './index';
import Ticket from './Ticket';

const Berth = define('Berth', {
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