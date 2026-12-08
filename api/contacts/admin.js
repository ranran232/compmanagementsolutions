import connectDB from '../../../../api/config/database.js';
import Contact from '../../../../api/models/Contact.js';

const withErrorHandling = (handler) => async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await handler(req, res);
  } catch (error) {
    console.error('Unhandled error in contacts/admin:', error);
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

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
  }

  try {
    // Simple validation
    const errors = [];
    const { name, email, phone, company, value, source, tags, notes } = req.body;

    if (!name?.trim()) errors.push({ path: 'name', msg: 'Name is required' });
    if (!email?.trim()) errors.push({ path: 'email', msg: 'Email is required' });
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push({ path: 'email', msg: 'Invalid email' });
    if (phone && phone.length > 20) errors.push({ path: 'phone', msg: 'Phone too long' });
    if (company && company.length > 100) errors.push({ path: 'company', msg: 'Company too long' });
    if (value !== undefined && (isNaN(value) || value < 0)) errors.push({ path: 'value', msg: 'Value must be positive' });
    if (source && source.length > 50) errors.push({ path: 'source', msg: 'Source too long' });
    if (tags) {
      const tagsArray = typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : tags;
      if (Array.isArray(tagsArray) && tagsArray.some(t => t.length > 50)) errors.push({ path: 'tags', msg: 'Tag too long' });
    }
    if (notes && notes.length > 3000) errors.push({ path: 'notes', msg: 'Notes too long' });

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Please check your input', details: errors }
      });
    }

    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || nameParts[0] || '';
    const tagArray = tags ? (typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : tags) : [];

    const query = { $or: [] };
    if (email) query.$or.push({ email: email.toLowerCase() });
    if (phone) query.$or.push({ phone });

    let contact = null;
    let isNew = false;

    if (query.$or.length > 0) {
      contact = await Contact.findOne(query).sort({ createdAt: -1 });
    }

    if (contact) {
      // Update existing lead
      contact.firstName = firstName;
      contact.lastName = lastName;
      if (email) contact.email = email.toLowerCase();
      if (phone) contact.phone = phone;
      if (company !== undefined) contact.company = company;
      if (value !== undefined) contact.value = parseFloat(value) || 0;
      if (source !== undefined) contact.source = source || 'admin';
      if (tags !== undefined) {
        contact.tags = tagArray;
        contact.assistance = tagArray;
      }
      if (notes !== undefined) {
        contact.message = notes || '';
        contact.notes = notes || '';
      }
      contact.ipAddress = req.headers['x-forwarded-for'] || 'unknown';
      contact.userAgent = req.headers['user-agent'] || 'unknown';

      await contact.save();
    } else {
      isNew = true;
      contact = await Contact.create({
        firstName,
        lastName,
        email: email.toLowerCase(),
        phone,
        company,
        value: parseFloat(value) || 0,
        source: source || 'admin',
        tags: tagArray,
        assistance: tagArray,
        message: notes || '',
        notes: notes || '',
        tag: 'general',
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
    console.error('Admin lead creation error:', error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_ENTRY', message: 'A contact with this email already exists' }
      });
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check your input',
          details: Object.values(error.errors).map(e => ({ path: e.path, msg: e.message }))
        }
      });
    }

    return res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'An error occurred while processing your request' }
    });
  }
};

export default withErrorHandling(handler);