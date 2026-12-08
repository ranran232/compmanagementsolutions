import connectDB from '../../api/config/database.js';
import Contact from '../../api/models/Contact.js';

const withErrorHandling = (handler) => async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await handler(req, res);
  } catch (error) {
    console.error('Unhandled error in consultations:', error);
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

  // GET /api/consultations - List probate leads
  if (req.method === 'GET') {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const status = req.query.status;
      const skip = (page - 1) * limit;

      const query = { tag: 'probate lead' };
      if (status) query.status = status;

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
        pagination: { page, limit, total, pages: Math.ceil(total / limit) }
      });
    } catch (error) {
      console.error('Error fetching consultations:', error);
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to fetch consultations' }
      });
    }
  }

  // POST /api/consultations - Create probate lead
  if (req.method === 'POST') {
    try {
      const { name, email, phone, company, value, source, tags, notes, address, city, role, occupancy } = req.body;

      // Simple validation
      if (!name?.trim() || !email?.trim()) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Name and email are required' }
        });
      }

      const nameParts = name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || nameParts[0] || '';
      const tagArray = req.body.tags ? (typeof req.body.tags === 'string' ? req.body.tags.split(',').map(t => t.trim()).filter(Boolean) : req.body.tags) : [];

      const query = { $or: [] };
      if (email) query.$or.push({ email: email.toLowerCase() });
      if (phone) query.$or.push({ phone });

      let contact = null;
      let isNew = false;

      if (query.$or.length > 0) {
        contact = await Contact.findOne(query).sort({ createdAt: -1 });
      }

      if (contact) {
        contact.firstName = firstName;
        contact.lastName = lastName;
        if (email) contact.email = email.toLowerCase();
        if (phone) contact.phone = phone;
        if (address !== undefined) contact.address = address;
        if (city !== undefined) contact.city = city;
        if (role !== undefined) contact.role = role;
        if (occupancy !== undefined) contact.occupancy = occupancy;
        if (company !== undefined) contact.company = company;
        if (value !== undefined) contact.value = parseFloat(value) || 0;
        if (source !== undefined) contact.source = source || 'probate';
        if (req.body.tags !== undefined) {
          contact.tags = tagArray;
          contact.assistance = tagArray;
        }
        if (req.body.notes !== undefined) {
          contact.message = req.body.notes || '';
          contact.notes = req.body.notes || '';
        }
        contact.ipAddress = req.headers['x-forwarded-for'] || 'unknown';
        contact.userAgent = req.headers['user-agent'] || 'unknown';
        contact.tag = 'probate lead';

        await contact.save();
      } else {
        isNew = true;
        contact = await Contact.create({
          firstName,
          lastName,
          email: email.toLowerCase(),
          phone,
          address,
          city,
          role,
          occupancy,
          company,
          value: parseFloat(value) || 0,
          source: source || 'probate',
          tags: tagArray,
          assistance: tagArray,
          message: req.body.notes || '',
          notes: req.body.notes || '',
          optIn: true,
          tag: 'probate lead',
          ipAddress: req.headers['x-forwarded-for'] || 'unknown',
          userAgent: req.headers['user-agent'] || 'unknown'
        });
      }

      return res.status(isNew ? 201 : 200).json({
        success: true,
        message: isNew ? 'Lead created successfully' : 'Lead updated successfully',
        data: contact
      });
    } catch (error) {
      console.error('Consultation creation error:', error);
      if (error.code === 11000) {
        return res.status(409).json({ success: false, error: { code: 'DUPLICATE_ENTRY', message: 'A contact with this email already exists' } });
      }
      return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'An error occurred' } });
    }
  }

  return res.status(405).json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
};

export default withErrorHandling(handler);