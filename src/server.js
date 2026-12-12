import 'dotenv/config';
import app from './app.js';
import connectDB from './config/db.js';

const port = Number(process.env.PORT) || 5000;

if (process.env.VERCEL !== '1') {
  try {
    await connectDB();
    app.listen(port, () => console.log(`Santhan Mobiles API listening on port ${port}`));
  } catch (error) {
    console.error('Unable to start API:', error.message);
    process.exitCode = 1;
  }
}
