
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';

import connectDB from './config/database.js';
import contactRoutes from './routes/contacts.js';
import consultationRoutes from './routes/consultations.js';
import authRoutes from './routes/auth.js';
import { requireAuth } from './middleware/auth.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// api/index.js is inside the api folder.
// The project root is one directory above it.
const projectRoot = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3001;

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors({
  origin: process.env.CORS_ORIGIN || true,
  credentials: true
}));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// Request logging
app.use((req, res, next) => {
  console.log(
    `${new Date().toISOString()} - ${req.method} ${req.originalUrl}`
  );
  next();
});

// ==========================================
// DATABASE CONNECTION
// ==========================================

// Connect to MongoDB for API requests.
// Using /api instead of /api/* avoids wildcard
// route syntax issues with Express 5.
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('Database connection error:', error);

    res.status(500).json({
      success: false,
      error: {
        code: 'DB_CONNECTION_FAILED',
        message: 'Database connection failed'
      }
    });
  }
});

// ==========================================
// API ROUTES
// ==========================================

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
});

// Authentication
app.use('/api/auth', authRoutes);

// CRM routes
app.use('/api/contacts', requireAuth, contactRoutes);
app.use('/api/consultations', requireAuth, consultationRoutes);

// API 404 handler
// Keep this before static files and page fallback.
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    }
  });
});

// ==========================================
// STATIC FILES
// ==========================================

app.use(express.static(projectRoot));

// ==========================================
// PAGE ROUTING
// ==========================================

app.use((req, res, next) => {
  const requestPath = req.path;

  // Probate page
  if (requestPath.startsWith('/probate')) {
    return res.sendFile(
      path.join(projectRoot, 'probate', 'index.html')
    );
  }

  // Privacy page
  if (requestPath.startsWith('/privacy')) {
    return res.sendFile(
      path.join(projectRoot, 'privacy', 'index.html')
    );
  }

  // Terms page
  if (requestPath.startsWith('/terms')) {
    return res.sendFile(
      path.join(projectRoot, 'terms', 'index.html')
    );
  }

  // Admin pages
  if (requestPath === '/admin' || requestPath === '/admin/') {
    return res.sendFile(
      path.join(projectRoot, 'admin', 'dashboard', 'index.html')
    );
  }

  if (
    requestPath === '/admin/login' ||
    requestPath === '/admin/login/'
  ) {
    return res.sendFile(
      path.join(projectRoot, 'admin', 'login', 'index.html')
    );
  }

  if (
    requestPath === '/admin/leads' ||
    requestPath === '/admin/leads/'
  ) {
    return res.sendFile(
      path.join(projectRoot, 'admin', 'leads', 'index.html')
    );
  }

  // Let Express handle any other unmatched requests.
  next();
});

// Homepage fallback
app.use((req, res) => {
  res.sendFile(path.join(projectRoot, 'index.html'));
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(500).json({
    success: false,
    error: {
      code: 'SERVER_ERROR',
      message: 'An unexpected error occurred'
    }
  });
});

// ==========================================
// LOCAL DEVELOPMENT
// ==========================================

if (process.env.VERCEL !== '1') {
  const startServer = async () => {
    try {
      await connectDB();

      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
        console.log(`Health check: http://localhost:${PORT}/api/health`);
        console.log(`Homepage: http://localhost:${PORT}/`);
        console.log(`Probate: http://localhost:${PORT}/probate`);
        console.log(`Admin Dashboard: http://localhost:${PORT}/admin`);
        console.log(`Admin Leads: http://localhost:${PORT}/admin/leads`);
        console.log(`Admin Login: http://localhost:${PORT}/admin/login`);
      });
    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  };

  startServer();
}

// Export Express app for Vercel
export default app;
