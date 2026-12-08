import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

let cachedConnection = null;

const connectDB = async () => {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  try {
    const uri = process.env.MONGODB_URI;
    console.log('MONGODB_URI check:', {
      exists: !!uri,
      prefix: uri?.substring(0, 20),
      allEnvKeys: Object.keys(process.env).filter(k => k.includes('MONGO') || k.includes('MONGODB'))
    });

    if (!uri) {
      throw new Error('MONGODB_URI is not defined in environment variables');
    }

    console.log('Connecting to MongoDB...');
    const conn = await mongoose.connect(uri, {
      dbName: 'compmanagement',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      bufferCommands: false,
    });

    cachedConnection = conn;
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('Database connection error:', error.message, error.stack);
    throw error;
  }
};

export default connectDB;