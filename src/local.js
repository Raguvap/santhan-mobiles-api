import 'dotenv/config';
import app from './app.js';

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`Santhan Mobiles API listening on port ${port}`);
});

server.on('error', (error) => {
  console.error('Unable to start Santhan Mobiles API:', error.message);
  process.exitCode = 1;
});
