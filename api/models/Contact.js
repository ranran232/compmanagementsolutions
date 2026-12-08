import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema({
  // Common fields
  firstName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
  },
  message: {
    type: String,
    trim: true,
    maxlength: 3000
  },

  // Tag to identify lead type
  tag: {
    type: String,
    required: true,
    enum: ['general', 'probate lead'],
    default: 'general'
  },

  // Pipeline stage (for Kanban board)
  stage: {
    type: String,
    enum: ['new', 'contacted', 'booked', 'won', 'lost'],
    default: 'new'
  },

  // Optional fields for consultation/probate leads
  phone: {
    type: String,
    trim: true,
    maxlength: 20
  },
  company: {
    type: String,
    trim: true,
    maxlength: 100
  },
  address: {
    type: String,
    trim: true,
    maxlength: 200
  },
  city: {
    type: String,
    trim: true,
    maxlength: 100
  },
  role: {
    type: String,
    trim: true,
    maxlength: 100
  },
  occupancy: {
    type: String,
    trim: true,
    maxlength: 50
  },
  assistance: [{
    type: String,
    trim: true,
    maxlength: 100
  }],
  optIn: {
    type: Boolean,
    default: false
  },

  // Metadata
  source: {
    type: String,
    default: 'homepage',
    enum: ['homepage', 'probate', 'admin', 'referral', 'website', 'social', 'email', 'event', 'cold_call', 'other']
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  status: {
    type: String,
    enum: ['new', 'contacted', 'qualified', 'scheduled', 'completed', 'archived'],
    default: 'new'
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 2000
  }
}, {
  timestamps: true
});

// Indexes for querying
contactSchema.index({ createdAt: -1 });
contactSchema.index({ email: 1 });
contactSchema.index({ tag: 1 });
contactSchema.index({ stage: 1 });
contactSchema.index({ status: 1 });
contactSchema.index({ source: 1 });

export default mongoose.model('Contact', contactSchema);