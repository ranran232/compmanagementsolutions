import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/database.js';
import contactRoutes from './routes/contacts.js';
import consultationRoutes from './routes/consultations.js';
import userRoutes from './routes/users.js';
import authRoutes from './routes/auth.js';
import { authenticateToken } from './middleware/auth.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes - MUST be registered BEFORE any catch-all routes
app.use('/api/contacts', contactRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', authenticateToken, userRoutes);

// Serve static files from project root
app.use(express.static(projectRoot));

// SPA fallback - serve index.html for non-API routes
// This must come AFTER all API routes
app.get('*', (req, res, next) => {
  // Skip API routes - let them be handled by the 404 handler below
  if (req.path.startsWith('/api/')) {
    return next();
  }
  // Serve probate page for /probate routes
  if (req.path.startsWith('/probate')) {
    return res.sendFile(path.join(projectRoot, 'probate', 'index.html'));
  }
  // Serve admin pages
  if (req.path.startsWith('/admin')) {
    if (req.path === '/admin' || req.path === '/admin/') {
      return res.sendFile(path.join(projectRoot, 'admin', 'dashboard', 'index.html'));
    }
    if (req.path === '/admin/login' || req.path === '/admin/login/') {
      return res.sendFile(path.join(projectRoot, 'admin', 'login', 'index.html'));
    }
    if (req.path === '/admin/users' || req.path === '/admin/users/') {
      return res.sendFile(path.join(projectRoot, 'admin', 'users', 'index.html'));
    }
    return res.sendFile(path.join(projectRoot, 'admin', 'leads', 'index.html'));
  }
  // Default to homepage
  res.sendFile(path.join(projectRoot, 'index.html'));
});

// 404 handler for API routes (catches any unmatched /api/* routes)
app.use('/api/*', (req, res) => {
  console.log(`API 404: ${req.method} ${req.path}`);
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`
    }
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'SERVER_ERROR',
      message: 'An unexpected error occurred'
    }
  });
});

// Start server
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
      console.log(`Admin Users: http://localhost:${PORT}/admin/users`);
      console.log(`Admin Login: http://localhost:${PORT}/admin/login`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;