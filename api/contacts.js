import connectDB from '../../api/config/database.js';
import Contact from '../../api/models/Contact.js';
import { validateContact } from '../_validation.js';

// Wrapper to ensure all responses are JSON
const withErrorHandling = (handler) => async (req, res) => {
  // Set CORS headers first
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await handler(req, res);
  } catch (error) {
    console.error('Unhandled error in contacts:', error);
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

  // GET /api/contacts - List contacts
  if (req.method === 'GET') {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const status = req.query.status;
      const tag = req.query.tag;
      const skip = (page - 1) * limit;

      const query = {};
      if (status) query.status = status;
      if (tag) query.tag = tag;

      const [contacts, total] = await Promise.all([
        Contact.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Contact.countDocuments(query)
      ]);

      return res.status(200).json({
        success: true,
        data: contacts,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      console.error('Error fetching contacts:', error);
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to fetch contacts' }
      });
    }
  }

  // POST /api/contacts - Create contact (homepage form)
  if (req.method === 'POST') {
    try {
      // Validate
      const errors = await validateContact(req.body);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Please check your input', details: errors.array() }
        });
      }

      const { firstName, lastName, email, phone, message } = req.body;

      const contact = await Contact.create({
        firstName,
        lastName,
        email: email.toLowerCase(),
        phone,
        message,
        tag: 'general',
        source: 'homepage',
        ipAddress: req.headers['x-forwarded-for'] || req.connection?.remoteAddress,
        userAgent: req.headers['user-agent']
      });

      console.log(`New contact: ${contact.firstName} ${contact.lastName} (${contact.email})`);

      return res.status(201).json({
        success: true,
        message: 'Thank you for your message. We will get back to you shortly.',
        data: contact
      });
    } catch (error) {
      console.error('Contact submission error:', error);
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_ENTRY', message: 'A contact with this email already exists' }
        });
      }
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to process your request' }
      });
    }
  }

  return res.status(405).json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
};

export default withErrorHandling(handler);