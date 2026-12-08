import connectDB from '../../../api/config/database.js';
import Contact from '../../../api/models/Contact.js';

// Wrapper to ensure all responses are JSON
const withErrorHandling = (handler) => async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    await handler(req, res);
  } catch (error) {
    console.error('Unhandled error in contacts/[id]:', error);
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

  const { id } = req.query;

  // Validate MongoDB ObjectId
  if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_ID', message: 'Invalid contact ID' }
    });
  }

  // GET /api/contacts/:id - Get single contact
  if (req.method === 'GET') {
    try {
      const contact = await Contact.findById(id).lean();
      if (!contact) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Contact not found' }
        });
      }
      return res.status(200).json({ success: true, data: contact });
    } catch (error) {
      console.error('Error fetching contact:', error);
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to fetch contact' }
      });
    }
  }

  // PATCH /api/contacts/:id - Update contact (stage/status/notes)
  if (req.method === 'PATCH') {
    try {
      const { status, stage, notes } = req.body;
      const validStatuses = ['new', 'contacted', 'qualified', 'scheduled', 'completed', 'archived'];
      const validStages = ['new', 'contacted', 'booked', 'won', 'lost'];

      const updateData = {};
      if (status) {
        if (!validStatuses.includes(status)) {
          return res.status(400).json({
            success: false,
            error: { code: 'INVALID_STATUS', message: 'Invalid status value' }
          });
        }
        updateData.status = status;
      }
      if (stage) {
        if (!validStages.includes(stage)) {
          return res.status(400).json({
            success: false,
            error: { code: 'INVALID_STAGE', message: 'Invalid stage value' }
          });
        }
        updateData.stage = stage;
      }
      if (notes !== undefined) {
        updateData.notes = notes;
      }

      const contact = await Contact.findByIdAndUpdate(id, updateData, { new: true });

      if (!contact) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Contact not found' }
        });
      }

      return res.status(200).json({ success: true, data: contact });
    } catch (error) {
      console.error('Error updating contact:', error);
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to update contact' }
      });
    }
  }

  // PUT /api/contacts/:id - Full update (admin)
  if (req.method === 'PUT') {
    try {
      const { name, email, phone, company, value, source, tags, notes, stage, status } = req.body;

      const updateData = {};

      if (name) {
        const nameParts = name.trim().split(' ');
        updateData.firstName = nameParts[0] || '';
        updateData.lastName = nameParts.slice(1).join(' ') || nameParts[0] || '';
      }
      if (email !== undefined) updateData.email = email.toLowerCase();
      if (phone !== undefined) updateData.phone = phone;
      if (company !== undefined) updateData.company = company;
      if (value !== undefined) updateData.value = parseFloat(value) || 0;
      if (source !== undefined) updateData.source = source;
      if (tags !== undefined) {
        updateData.tags = typeof tags === 'string'
          ? tags.split(',').map(t => t.trim()).filter(Boolean)
          : tags;
        updateData.assistance = updateData.tags;
      }
      if (notes !== undefined) {
        updateData.notes = notes;
        updateData.message = notes;
      }
      if (stage !== undefined) updateData.stage = stage;
      if (status !== undefined) updateData.status = status;

      const contact = await Contact.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });

      if (!contact) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Contact not found' }
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Lead updated successfully',
        data: contact
      });
    } catch (error) {
      console.error('Error updating lead:', error);
      if (error.name === 'CastError') {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_ID', message: 'Invalid contact ID' }
        });
      }
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to update lead' }
      });
    }
  }

  // DELETE /api/contacts/:id - Delete contact
  if (req.method === 'DELETE') {
    try {
      const contact = await Contact.findByIdAndDelete(id);

      if (!contact) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Contact not found' }
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Lead deleted successfully',
        data: { id: contact._id }
      });
    } catch (error) {
      console.error('Error deleting lead:', error);
      if (error.name === 'CastError') {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_ID', message: 'Invalid contact ID' }
        });
      }
      return res.status(500).json({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to delete lead' }
      });
    }
  }

  return res.status(405).json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
};

export default withErrorHandling(handler);