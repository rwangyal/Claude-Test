import dotenv from 'dotenv';
import path from 'path';
import type { SignOptions } from 'jsonwebtoken';

type TokenLifetime = NonNullable<SignOptions['expiresIn']>;

dotenv.config({ path: path.join(__dirname, '../../.env') });

interface Config {
  env: string;
  port: number;
  apiPrefix: string;
  database: {
    url: string;
  };
  redis: {
    url: string;
  };
  jwt: {
    secret: string;
    expiresIn: TokenLifetime;
    refreshSecret: string;
    refreshExpiresIn: TokenLifetime;
  };
  cors: {
    origin: string;
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
  email: {
    sendgridApiKey: string;
    from: string;
    fromName: string;
  };
  sms: {
    accountSid: string;
    authToken: string;
    phoneNumber: string;
  };
  stripe: {
    secretKey: string;
    publishableKey: string;
    webhookSecret: string;
  };
  aws: {
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    s3Bucket: string;
  };
  googleMaps: {
    apiKey: string;
  };
  gps: {
    provider: string;
    apiKey: string;
    apiUrl: string;
  };
  logging: {
    level: string;
    file: string;
  };
  businessRules: {
    minBookingLeadHours: number;
    maxBookingAdvanceDays: number;
    cancellationNoticeHours: number;
    cancellationFeePercent: number;
    maxShipmentsPerBooking: number;
  };
}

const config: Config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiPrefix: process.env.API_PREFIX || '/api',

  database: {
    url: process.env.DATABASE_URL || 'postgresql://wfs_user:wfs_password_dev@localhost:5432/wfs_shuttle',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev_jwt_secret',
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as TokenLifetime,
    refreshSecret: process.env.REFRESH_TOKEN_SECRET || 'dev_refresh_secret',
    refreshExpiresIn: (process.env.REFRESH_TOKEN_EXPIRES_IN || '30d') as TokenLifetime,
  },

  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },

  email: {
    sendgridApiKey: process.env.SENDGRID_API_KEY || '',
    from: process.env.EMAIL_FROM || 'noreply@wfs-shuttle.com',
    fromName: process.env.EMAIL_FROM_NAME || 'WFS Shuttle Service',
  },

  sms: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
  },

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },

  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    region: process.env.AWS_REGION || 'us-east-1',
    s3Bucket: process.env.AWS_S3_BUCKET || 'wfs-shuttle-uploads',
  },

  googleMaps: {
    apiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  },

  gps: {
    provider: process.env.GPS_PROVIDER || 'samsara',
    apiKey: process.env.GPS_API_KEY || '',
    apiUrl: process.env.GPS_API_URL || '',
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log',
  },

  businessRules: {
    minBookingLeadHours: parseInt(process.env.MIN_BOOKING_LEAD_HOURS || '2', 10),
    maxBookingAdvanceDays: parseInt(process.env.MAX_BOOKING_ADVANCE_DAYS || '30', 10),
    cancellationNoticeHours: parseInt(process.env.CANCELLATION_NOTICE_HOURS || '10', 10),
    cancellationFeePercent: parseFloat(process.env.CANCELLATION_FEE_PERCENT || '50'),
    maxShipmentsPerBooking: parseInt(process.env.MAX_SHIPMENTS_PER_BOOKING || '5', 10),
  },
};

export default config;
