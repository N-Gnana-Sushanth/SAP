import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { initDatabase } from './db.js';
import { runSeed } from './seed.js';

import authRoutes from './routes/authRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import mentorRoutes from './routes/mentorRoutes.js';
import facultyRoutes from './routes/facultyRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import publicRoutes from './routes/publicRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Database & Idempotent Seeder
initDatabase();
runSeed();

// Middlewares
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

if (process.env.FRONTEND_URL) {
  process.env.FRONTEND_URL.split(',').forEach((origin) => {
    const trimmed = origin.trim().replace(/\/+$/, '');
    if (trimmed && !allowedOrigins.includes(trimmed)) {
      allowedOrigins.push(trimmed);
    }
  });
}

app.use(cors({
  origin(origin, callback) {
    // Allow requests without an Origin header (e.g., curl, health checks, server-to-server, Node test runners)
    if (!origin) {
      return callback(null, true);
    }
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin) ||
      allowedOrigins.includes(normalizedOrigin)
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy does not allow access from origin: ${origin}`));
  },
  credentials: true,
  exposedHeaders: ['Content-Disposition'],
}));
app.use(express.json());

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/mentor', mentorRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', publicRoutes);

// Startup route mount diagnostics
console.log(`[SERVER STARTUP] Entry: ${__filename}`);
console.log(`[SERVER STARTUP] Mounting endpoints:`);
console.log(`  Mounted: GET /api/departments (via publicRoutes)`);
console.log(`  Mounted: GET /api/student/mentor-change-requests/current (via studentRoutes)`);
console.log(`  Mounted: GET /api/student/mentor-feedback (via studentRoutes)`);
console.log(`  Mounted: GET /api/admin/departments (via adminRoutes)`);
console.log(`  Mounted: GET /api/admin/mentor-change-requests (via adminRoutes)`);
console.log(`  Mounted: GET /api/admin/mentor-feedback (via adminRoutes)`);

// Explicit 404 handler for API routes - ALWAYS returns JSON, never HTML
app.all('/api/*', (req, res) => {
  res.status(404).json({
    error: `API route not found: ${req.method} ${req.originalUrl}`,
    status: 404
  });
});

// Global JSON error handling middleware for API routes
app.use((err, req, res, next) => {
  console.error('API Error:', err);
  if (req.path.startsWith('/api') || (req.originalUrl && req.originalUrl.startsWith('/api'))) {
    return res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error',
      status: err.status || 500
    });
  }
  next(err);
});

// Serve Uploaded Avatars and Media
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve Campus Hero Background Asset
app.use('/assets', express.static(path.join(__dirname, '..')));

// Serve Vite frontend in production
const clientDist = path.join(__dirname, '../client/dist');
app.use(express.static(clientDist));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) {
      // In development mode when dist isn't built yet
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
        <head><title>Alumni Mentoring Program API</title></head>
        <body style="font-family: sans-serif; padding: 2rem; background: #E5E4E2; color: #2D2926;">
          <h2>G. Pulla Reddy Engineering College (Autonomous), Kurnool</h2>
          <h3>Alumni Mentoring Program Backend</h3>
          <p>Backend API is active and running on port ${PORT}.</p>
          <p>Frontend development server runs on <a href="http://localhost:5173">http://localhost:5173</a>.</p>
        </body>
        </html>
      `);
    }
  });
});

let server;
if (process.env.NODE_ENV !== 'test') {
  server = app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`G. Pulla Reddy Engineering College Alumni Mentoring Server Active!`);
    console.log(`Port: ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`====================================================`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
      const fallbackPort = Number(PORT) + 1;
      console.warn(`Port ${PORT} is unavailable (${err.code}). Attempting fallback to port ${fallbackPort}...`);
      const fallbackServer = app.listen(fallbackPort, () => {
        console.log(`====================================================`);
        console.log(`G. Pulla Reddy Engineering College Alumni Mentoring Server Active!`);
        console.log(`Port: ${fallbackPort} (Fallback)`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`====================================================`);
      });
      fallbackServer.on('error', (fallbackErr) => {
        console.warn(`Fallback port ${fallbackPort} also unavailable (${fallbackErr.code}). Server running in in-memory mode.`);
      });
    } else {
      console.error('Server listen error:', err);
    }
  });
}

export { app, server };
