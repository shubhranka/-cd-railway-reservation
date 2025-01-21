import { DataTypes } from 'sequelize';
import sequelize from './index.js';

const Passenger = sequelize.define('Passenger', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  age: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  gender: {
    type: DataTypes.ENUM('Male', 'Female', 'Other'),
    allowNull: false,
  },
  is_child: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  hasChild: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  parent_id: {
    type: DataTypes.UUID,
    allowNull: true,
  },
}, {
  tableName: 'passengers',
  timestamps: true,
});

Passenger.belongsTo(Passenger, { as: 'Parent', foreignKey: 'parent_id' });
Passenger.hasMany(Passenger, { as: 'Children', foreignKey: 'parent_id' });

export default Passenger;