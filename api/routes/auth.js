import express from 'express';
import { body, validationResult } from 'express-validator';

const router = express.Router();

const PASSCODE = process.env.ADMIN_PASSCODE || 'Cmpmanagement0923';

// POST /api/auth/login - Verify passcode and set cookie
router.post('/login', [
  body('passcode')
    .notEmpty()
    .withMessage('Passcode is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Passcode is required'
        }
      });
    }

    const { passcode } = req.body;

    if (passcode !== PASSCODE) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_PASSCODE',
          message: 'Invalid passcode'
        }
      });
    }

    res.cookie('admin_token', 'authenticated', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({
      success: true,
      message: 'Logged in successfully'
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Login failed'
      }
    });
  }
});

// POST /api/auth/logout - Clear cookie
router.post('/logout', (req, res) => {
  res.clearCookie('admin_token');
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// GET /api/auth/me - Check if authenticated
router.get('/me', (req, res) => {
  const token = req.cookies.admin_token;
  if (token === 'authenticated') {
    return res.json({ success: true, authenticated: true });
  }
  return res.status(401).json({
    success: false,
    error: {
      code: 'UNAUTHORIZED',
      message: 'Authentication required'
    }
  });
});

export default router;
