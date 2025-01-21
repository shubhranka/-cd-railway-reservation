// require('dotenv').config();

import 'dotenv/config'
import express from 'express';
import pkg from 'body-parser';
import sequelize from './models/index.js';
import Berth from './models/Berth.js';
import routes from './routes/index.js';
const { json } = pkg;

(async () => {
  if (process.env.NODE_ENV === 'test') {
    return
  }
  
  try {
    await sequelize.authenticate();
    console.log('Database connected.');

    await sequelize.sync({alter: true});
    console.log('Models synchronized.');

    await populateBerth();
    
  } catch (error) {
    console.error('Unable to connect to the database:', error);
  }
})();

export async function populateBerth(){
  // Pre-populate Berths if not already populated
  const berthCount = await Berth.count()
  if (berthCount === 0) {
    // Initialize berths based on constraints
    const berths = [];
    for (let i = 1; i <= 63; i++) {
      berths.push({
        berth_type: getBerthType(i),
        is_available: true,
        id: i
      });
    }
    for(let i = 1; i <= 9; i++) {
      berths.push({
        berth_type: 'SIDE LOWER',
        is_available: true,
        rac_berth: true,
        rac_status: 0,
        id: i+63
      });
    }
    await Berth.bulkCreate(berths);
    console.log('Berths initialized.');
  }
} 

function getBerthType(berthNumber) {
  // Logic to determine berth type based on number
  // For simplicity, rotating through types
  const types = ['LOWER', 'MIDDLE', 'UPPER', 'LOWER', 'MIDDLE', 'UPPER', 'SIDE LOWER', 'SIDE UPPER'];
  return types[(berthNumber - 1) % types.length];
}

const app = express();

app.use(json());
app.use('/api/v1', routes);

let server;

if(process.env.NODE_ENV === 'test') {
  server = app.listen(() => {
    console.log('Server running on port 0');
  });
}else{
  const PORT = process.env.PORT;
  
  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}


export default server;