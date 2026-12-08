import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/database.js';
import contactRoutes from './routes/contacts.js';
import consultationRoutes from './routes/consultations.js';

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

// Serve static files from project root
app.use(express.static(projectRoot));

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

// API Routes
app.use('/api/contacts', contactRoutes);
app.use('/api/consultations', consultationRoutes);

// SPA fallback - serve index.html for non-API routes
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  // Serve probate page for /probate routes
  if (req.path.startsWith('/probate')) {
    return res.sendFile(path.join(projectRoot, 'probate', 'index.html'));
  }
  // Serve admin pages
  if (req.path.startsWith('/admin')) {
    const adminPath = req.path === '/admin' || req.path === '/admin/'
      ? path.join(projectRoot, 'admin', 'dashboard', 'index.html')
      : path.join(projectRoot, 'admin', 'leads', 'index.html');
    return res.sendFile(adminPath);
  }
  // Default to homepage
  res.sendFile(path.join(projectRoot, 'index.html'));
});

// 404 handler for API
app.use('/api/*', (req, res) => {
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
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;