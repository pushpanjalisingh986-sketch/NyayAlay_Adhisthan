const corsOrigins = (
  process.env.CORS_ORIGINS ||
  (process.env.NODE_ENV === 'production'
    ? ''
    : 'http://localhost:3000,http://localhost:5173')
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export default () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.APP_PORT || '3000', 10),
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  databaseUrl: process.env.DATABASE_URL,
  corsOrigins,
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  internalServiceKey: process.env.INTERNAL_SERVICE_KEY,
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://ai-service:8000',
});