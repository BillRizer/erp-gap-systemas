export const configuration = () => ({
  app: {
    nodeEnv: process.env.NODE_ENV,
    port: parseInt(process.env.PORT ?? '3002', 10),
  },
  postgres: {
    host: process.env.POSTGRES_HOST,
    port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
    username: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB,
  },
  redis: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD,
  },
  frontend: {
    url: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  },
  mail: {
    from: process.env.MAIL_FROM || 'noreply@example.com',
  },
  mailgun: {
    url: process.env.MAILGUN_URL || 'https://api.mailgun.net',
    domain: process.env.MAILGUN_DOMAIN,
    sendingKey: process.env.MAILGUN_SENDING_KEY,
  },
});

export type Configuration = ReturnType<typeof configuration>;
