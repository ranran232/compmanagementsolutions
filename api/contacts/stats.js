import connectDB from '../../../../api/config/database.js';
import Contact from '../../../../api/models/Contact.js';

const withErrorHandling = (handler) => async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await handler(req, res);
  } catch (error) {
    console.error('Unhandled error in contacts/stats:', error);
    if (!res.writableEnded) {
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Internal server error' }
      });
    }
  }
};

const handler = async (req, res) => {
  await connectDB();

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
  }

  try {
    const stats = await Contact.aggregate([
      {
        $group: {
          _id: '$tag',
          count: { $sum: 1 },
          latest: { $max: '$createdAt' }
        }
      }
    ]);

    const total = await Contact.countDocuments();
    const statusCounts = await Contact.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    return res.status(200).json({
      success: true,
      data: {
        total,
        byTag: stats,
        byStatus: statusCounts
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch stats' }
    });
  }
};

export default withErrorHandling(handler);