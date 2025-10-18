import dotenv from 'dotenv';
import type ms from 'ms';

dotenv.config();

const config = {
  PORT: 5020,
  NODE_ENV: process.env.NODE_ENV,
  WHITELIST_ORIGINS: [
    // 'http://localhost:5173'
    'https://attendence.aiims.edu'

  ],
  MONGO_URI: process.env.MONGO_URL,
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY as ms.StringValue,
  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY as ms.StringValue,
  WHITELIST_SUPERADMIN_MAIL: 'basiljijiwork@gmail.com',
  SUPERADMIN_PASSWORD: process.env.SUPERADMIN_PASSWORD || 'basil@123',
  SUPERADMIN_MAIL: process.env.SUPERADMIN_MAIL || 'basiljijiwork@gmail.com',
  SUPERADMIN_USERNAME: process.env.SUPERADMIN_USERNAME || 'SUPERADMIN',
  FACE_API_BASE_URL: process.env.FACE_API_BASE_URL || 'https://api.face-recognition.com',
  FACE_API_KEY: process.env.FACE_API_KEY || '',
  defaultResLimit: 20,
  defaultResOffset: 0,
};

export default config;
