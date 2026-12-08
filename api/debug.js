export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const uri = process.env.MONGODB_URI;
  const hasUri = !!uri;
  const prefix = uri?.substring(0, 20) || 'NOT_SET';

  // Try to connect with a timeout
  let connStatus = 'not_attempted';
  let connError = null;

  try {
    const mongoose = await import('mongoose');
    if (process.env.MONGODB_URI) {
      await mongoose.default.connect(process.env.MONGODB_URI, {
        dbName: 'compmanagement',
        serverSelectionTimeoutMS: 3000,
        bufferCommands: false,
      });
      connStatus = 'connected';
      await mongoose.default.disconnect();
    } else {
      connStatus = 'no_uri';
    }
  } catch (e) {
    connStatus = 'failed';
    connError = e.message;
  }

  return res.status(200).json({
    success: true,
    hasMongoUri: !!process.env.MONGODB_URI,
    mongoUriPrefix: process.env.MONGODB_URI?.substring(0, 20) || 'NOT_SET',
    connStatus,
    connError,
    vercelEnv: process.env.VERCEL_ENV,
    nodeEnv: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
}