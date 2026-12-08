import express from 'express';
import { body, validationResult, param } from 'express-validator';
import Contact from '../models/Contact.js';

const router = express.Router();

// Validation middleware for general contact form (homepage)
const validateContact = [
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name must be less than 50 characters'),
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name must be less than 50 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone must be less than 20 characters'),
  body('message')
    .trim()
    .notEmpty()
    .withMessage('Message is required')
    .isLength({ max: 2000 })
    .withMessage('Message must be less than 2000 characters'),
];

// Validation middleware for full lead update (admin)
const validateLeadUpdate = [
  param('id').isMongoId().withMessage('Invalid lead ID'),
  body('name')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Name must be less than 100 characters'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone must be less than 20 characters'),
  body('company')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Company must be less than 100 characters'),
  body('value')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Value must be a positive number'),
  body('source')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Source must be less than 50 characters'),
  body('tags')
    .optional()
    .custom((value) => {
      if (value === undefined || value === null || value === '') return true;
      // Accept both comma-separated string and array
      if (typeof value === 'string') {
        const tags = value.split(',').map(t => t.trim()).filter(Boolean);
        if (tags.some(t => t.length > 50)) {
          throw new Error('Each tag must be less than 50 characters');
        }
        return true;
      }
      if (Array.isArray(value)) {
        if (value.some(t => typeof t !== 'string' || t.length > 50)) {
          throw new Error('Each tag must be a string less than 50 characters');
        }
        return true;
      }
      throw new Error('Tags must be a comma-separated string or array');
    }),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Notes must be less than 3000 characters'),
  body('stage')
    .optional()
    .isIn(['new', 'contacted', 'booked', 'won', 'lost'])
    .withMessage('Invalid stage'),
  body('status')
    .optional()
    .isIn(['new', 'contacted', 'qualified', 'scheduled', 'completed', 'archived'])
    .withMessage('Invalid status'),
];

// POST /api/contacts - Submit general contact form (homepage)
router.post('/', validateContact, async (req, res) => {
  try {
    // Check validation results
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check your input',
          details: errors.array()
        }
      });
    }

    const { firstName, lastName, email, phone, message } = req.body;

    // Create contact record with "general" tag
    const contact = await Contact.create({
      firstName,
      lastName,
      email,
      phone,
      message,
      tag: 'general',  // Tag to identify general leads
      source: 'homepage',
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.get('User-Agent')
    });

    console.log(`New general contact submitted: ${contact.firstName} ${contact.lastName} (${contact.email})`);

    res.status(201).json({
      success: true,
      message: 'Thank you for your message. We will get back to you shortly.',
      data: contact
    });
  } catch (error) {
    console.error('Contact submission error:', error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_ENTRY',
          message: 'A contact with this email already exists'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'An error occurred while processing your request. Please try again later.'
      }
    });
  }
});

// POST /api/contacts/admin - Create lead from admin panel
const validateAdminLead = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name must be less than 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone must be less than 20 characters'),
  body('company')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Company must be less than 100 characters'),
  body('value')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Value must be a positive number'),
  body('source')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Source must be less than 50 characters'),
  body('tags')
    .optional()
    .trim()
    .custom((value) => {
      if (value && value.split(',').some(t => t.trim().length > 50)) {
        throw new Error('Each tag must be less than 50 characters');
      }
      return true;
    }),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Notes must be less than 3000 characters'),
];

router.post('/admin', validateAdminLead, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check your input',
          details: errors.array()
        }
      });
    }

    const {
      name,
      email,
      phone,
      company,
      value,
      source,
      tags,
      notes
    } = req.body;

    // Split name into firstName and lastName
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || nameParts[0] || ''; // Use first name if no last name

    // Parse tags
    const tagArray = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];

    // Check for existing lead by email or phone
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
      contact.ipAddress = req.ip || req.connection?.remoteAddress;
      contact.userAgent = req.get('User-Agent');

      await contact.save();

      console.log(`Existing lead updated: ${contact.firstName} ${contact.lastName} (${contact.email})`);
    } else {
      // Create new lead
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
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.get('User-Agent')
      });

      console.log(`New admin lead created: ${contact.firstName} ${contact.lastName} (${contact.email})`);
    }

    res.status(isNew ? 201 : 200).json({
      success: true,
      message: isNew ? 'Lead created successfully' : 'Lead updated successfully',
      data: contact
    });
  } catch (error) {
    console.error('Admin lead creation error:', error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_ENTRY',
          message: 'A contact with this email already exists'
        }
      });
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check your input',
          details: Object.values(error.errors).map(e => ({
            path: e.path,
            msg: e.message
          }))
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'An error occurred while creating the lead'
      }
    });
  }
});

// GET /api/contacts - Get all contacts (with optional tag filter)
router.get('/', async (req, res) => {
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

    res.json({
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
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch contacts'
      }
    });
  }
});

// GET /api/contacts/stats - Get lead stats by tag
router.get('/stats', async (req, res) => {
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

    res.json({
      success: true,
      data: {
        total,
        byTag: stats,
        byStatus: statusCounts
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch stats'
      }
    });
  }
});

// PATCH /api/contacts/:id - Update contact (status, stage, notes)
router.patch('/:id', async (req, res) => {
  try {
    const { status, stage, notes } = req.body;
    const validStatuses = ['new', 'contacted', 'qualified', 'scheduled', 'completed', 'archived'];
    const validStages = ['new', 'contacted', 'booked', 'won', 'lost'];

    const updateData = {};
    if (status) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: 'Invalid status value'
          }
        });
      }
      updateData.status = status;
    }
    if (stage) {
      if (!validStages.includes(stage)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_STAGE',
            message: 'Invalid stage value'
          }
        });
      }
      updateData.stage = stage;
    }
    if (notes !== undefined) {
      updateData.notes = notes;
    }

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Contact not found'
        }
      });
    }

    res.json({
      success: true,
      data: contact
    });
  } catch (error) {
    console.error('Error updating contact:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to update contact'
      }
    });
  }
});

// PUT /api/contacts/:id - Full update with all fields (admin)
router.put('/:id', validateLeadUpdate, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check your input',
          details: errors.array()
        }
      });
    }

    const {
      name,
      email,
      phone,
      company,
      value,
      source,
      tags,
      notes,
      stage,
      status
    } = req.body;

    const updateData = {};

    // Split name into firstName and lastName if provided
    if (name) {
      const nameParts = name.trim().split(' ');
      updateData.firstName = nameParts[0] || '';
      updateData.lastName = nameParts.slice(1).join(' ') || '';
    }

    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (company !== undefined) updateData.company = company;
    if (value !== undefined) updateData.value = value;
    if (source !== undefined) updateData.source = source;
    if (tags !== undefined) updateData.tags = tags;
    if (notes !== undefined) updateData.notes = notes;
    if (stage !== undefined) updateData.stage = stage;
    if (status !== undefined) updateData.status = status;

    // Also update assistance array if tags changed (for probate leads)
    if (tags !== undefined) {
      updateData.assistance = tags;
    }

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Contact not found'
        }
      });
    }

    res.json({
      success: true,
      message: 'Lead updated successfully',
      data: contact
    });
  } catch (error) {
    console.error('Error updating lead:', error);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ID',
          message: 'Invalid lead ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to update lead'
      }
    });
  }
});

// DELETE /api/contacts/:id - Delete a lead
router.delete('/:id', async (req, res) => {
  try {
    if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ID',
          message: 'Invalid lead ID'
        }
      });
    }

    const contact = await Contact.findByIdAndDelete(req.params.id);

    if (!contact) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Contact not found'
        }
      });
    }

    res.json({
      success: true,
      message: 'Lead deleted successfully',
      data: { id: contact._id }
    });
  } catch (error) {
    console.error('Error deleting lead:', error);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ID',
          message: 'Invalid lead ID'
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to delete lead'
      }
    });
  }
});

export default router;