import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import compression from 'compression';
import fileUpload from 'express-fileupload';

import type { CorsOptions } from 'cors';

import config from '@/config';
import limiter from '@/lib/express_rate_limit';
import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import { logger } from '@/lib/winston';

import v1Routes from '@/routes/v1';
import { generateSuperAdminAccount } from './utils';

const app = express();

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (
      config.NODE_ENV === 'development' ||
      !origin ||
      config.WHITELIST_ORIGINS.includes(origin)
    ) {
      callback(null, true);
    } else {
      callback(
        new Error(`CORS Error: ${origin} is not allowed by CORS`),
        false,
      );
      logger.warn(`CORS Error: ${origin} is not allowed by CORS`);
    }
  },
  credentials: true,
};

// File upload middleware - MUST be the very first middleware
app.use(
  fileUpload({
    limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit
    abortOnLimit: true,
    responseOnLimit: 'File size limit has been reached',
    createParentPath: true,
    useTempFiles: false, // Keep files in memory for processing
    debug: true, // Enable debug mode
  }),
);

app.use(cors(corsOptions));

// Debug middleware to check if fileUpload is working - BEFORE body parsing
app.use((req, res, next) => {
  if (req.path.includes('/attendances/punch') || req.path.includes('/faces/enroll')) {
    console.log('=== FILE UPLOAD MIDDLEWARE DEBUG ===');
    console.log('Path:', req.path);
    console.log('Method:', req.method);
    console.log('Content-Type:', req.headers['content-type']);
    console.log('After fileUpload middleware:');
    console.log('req.files:', req.files);
    console.log('req.body:', req.body);
    console.log('req.headers:', req.headers);
    console.log('====================================');
  }
  next();
});

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

app.use(helmet());

app.use(limiter);

app.use(compression({ threshold: 1024 }));

// Test endpoint for file uploads
app.post('/test-upload', (req, res) => {
  console.log('=== TEST UPLOAD ENDPOINT ===');
  console.log('Files:', req.files);
  console.log('Body:', req.body);
  console.log('Headers:', req.headers);
  console.log('============================');
  
  res.json({
    success: true,
    files: req.files,
    body: req.body,
    message: 'Test upload successful'
  });
});

// Test endpoint for face enrollment debugging
app.post('/test-face-enroll', (req, res) => {
  console.log('=== TEST FACE ENROLLMENT ENDPOINT ===');
  console.log('Path:', req.path);
  console.log('Method:', req.method);
  console.log('Content-Type:', req.headers['content-type']);
  console.log('Files:', req.files);
  console.log('Body:', req.body);
  console.log('Headers:', req.headers);
  console.log('Body keys:', Object.keys(req.body));
  console.log('Files keys:', req.files ? Object.keys(req.files) : 'No files');
  console.log('=====================================');
  
  res.json({
    success: true,
    files: req.files,
    body: req.body,
    message: 'Test face enrollment successful',
    debug: {
      hasFiles: !!req.files,
      hasImageInBody: !!req.body.image,
      bodyKeys: Object.keys(req.body),
      filesKeys: req.files ? Object.keys(req.files) : []
    }
  });
});

// Debug middleware to log file uploads
app.use((req, res, next) => {
  if (req.path.includes('/attendances/punch') || req.path.includes('/faces/enroll')) {
    console.log('=== FILE UPLOAD DEBUG ===');
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Files object:', req.files);
    console.log('Files type:', typeof req.files);
    console.log('Files keys:', req.files ? Object.keys(req.files) : 'No files');
    console.log('Body object:', req.body);
    console.log('Body keys:', Object.keys(req.body));
    console.log('Raw body type:', typeof req.body);
    console.log('Request method:', req.method);
    console.log('Request path:', req.path);
    console.log('========================');
  }
  next();
});

(async () => {
  try {
    await connectToDatabase();
    await generateSuperAdminAccount();
    app.use('/api/v1', v1Routes);

    app.listen(config.PORT, () => {
      logger.info(`Server is running on port http://localhost:${config.PORT}`);
    });
  } catch (err) {
    logger.warn('Failed to start server', err);

    if (config.NODE_ENV === 'production') {
      process.exit(1);
    }
  }
})();

const handleServerShutdown = async () => {
  try {
    await disconnectFromDatabase();
    logger.warn('Server SHUTDOWN');
    process.exit(0);
  } catch (err) {
    logger.error('Error during server shutdown:', err);
    process.exit(1);
  }
};

process.on('SIGTERM', handleServerShutdown);
process.on('SIGINT', handleServerShutdown);
