export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const hasMongoUri = !!process.env.MONGODB_URI;
  const mongoUriPrefix = process.env.MONGODB_URI?.substring(0, 20) || 'NOT_SET';

  return res.status(200).json({
    success: true,
    hasMongoUri,
    mongoUriPrefix,
    nodeEnv: process.env.NODE_ENV,
    vercelEnv: process.env.VERCEL_ENV,
  });
}