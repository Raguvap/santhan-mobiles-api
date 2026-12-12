import mongoose from 'mongoose';

const connectionCache = globalThis.__santhanMobilesMongo || {
  connectionPromise: null,
};

globalThis.__santhanMobilesMongo = connectionCache;

export default async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');

  if (mongoose.connection.readyState === 2 && connectionCache.connectionPromise) {
    await connectionCache.connectionPromise;
    return mongoose.connection;
  }

  connectionCache.connectionPromise = null;
  const connectionPromise = mongoose.connect(process.env.MONGODB_URI, {
    bufferCommands: false,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
  }).then(() => mongoose.connection).catch((error) => {
    if (connectionCache.connectionPromise === connectionPromise) {
      connectionCache.connectionPromise = null;
    }
    throw error;
  });
  connectionCache.connectionPromise = connectionPromise;
  return connectionPromise;
}
