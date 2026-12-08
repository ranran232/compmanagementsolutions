import express from 'express';
import { body, validationResult } from 'express-validator';
import Contact from '../models/Contact.js';

const router = express.Router();

// Validation middleware for consultation/probate leads
const validateConsultation = [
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
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .isLength({ max: 20 })
    .withMessage('Phone number must be less than 20 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('address')
    .trim()
    .notEmpty()
    .withMessage('Property address is required')
    .isLength({ max: 200 })
    .withMessage('Address must be less than 200 characters'),
  body('city')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('City must be less than 100 characters'),
  body('role')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Role must be less than 100 characters'),
  body('occupancy')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Occupancy must be less than 50 characters'),
  body('assistance')
    .optional()
    .isArray()
    .withMessage('Assistance must be an array'),
  body('assistance.*')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Assistance option too long'),
  body('message')
    .optional()
    .trim()
    .isLength({ max: 3000 })
    .withMessage('Message must be less than 3000 characters'),
  body('optIn')
    .isBoolean()
    .withMessage('Opt-in confirmation is required')
    .custom((value) => {
      if (value !== true) {
        throw new Error('You must agree to be contacted');
      }
      return true;
    }),
];

// POST /api/consultations - Submit consultation form (stored as Contact with "probate lead" tag)
router.post('/', validateConsultation, async (req, res) => {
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

    const {
      firstName,
      lastName,
      phone,
      email,
      address,
      city,
      role,
      occupancy,
      assistance,
      message,
      optIn
    } = req.body;

    // Create contact record with "probate lead" tag
    const contact = await Contact.create({
      firstName,
      lastName,
      phone,
      email,
      address,
      city: city || '',
      role: role || '',
      occupancy: occupancy || '',
      assistance: assistance || [],
      message: message || '',
      optIn,
      tag: 'probate lead',  // Tag to identify probate leads
      source: 'probate',
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.get('User-Agent')
    });

    console.log(`New probate lead submitted: ${contact.firstName} ${contact.lastName} (${contact.email}) - ${contact.address}`);

    res.status(201).json({
      success: true,
      message: 'Thank you for requesting a consultation. We will contact you shortly to schedule.',
      data: {
        id: contact._id,
        tag: contact.tag,
        createdAt: contact.createdAt
      }
    });
  } catch (error) {
    console.error('Consultation submission error:', error);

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

// GET /api/consultations - Get all probate leads (filtered by tag)
router.get('/', async (req, res) => {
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
    console.error('Error fetching consultations:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch consultations'
      }
    });
  }
});

// GET /api/consultations/:id - Get single probate lead
router.get('/:id', async (req, res) => {
  try {
    const contact = await Contact.findOne({ _id: req.params.id, tag: 'probate lead' }).lean();

    if (!contact) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Consultation not found'
        }
      });
    }

    res.json({
      success: true,
      data: contact
    });
  } catch (error) {
    console.error('Error fetching consultation:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch consultation'
      }
    });
  }
});

// PATCH /api/consultations/:id - Update probate lead
router.patch('/:id', async (req, res) => {
  try {
    const { status, notes } = req.body;
    const validStatuses = ['new', 'contacted', 'qualified', 'scheduled', 'completed', 'archived'];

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
    if (notes !== undefined) {
      updateData.notes = notes;
    }

    const contact = await Contact.findOneAndUpdate(
      { _id: req.params.id, tag: 'probate lead' },
      updateData,
      { new: true }
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Consultation not found'
        }
      });
    }

    res.json({
      success: true,
      data: contact
    });
  } catch (error) {
    console.error('Error updating consultation:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to update consultation'
      }
    });
  }
});

export default router;