import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('dev', 'prod', 'test')
    .default('dev'),
  PORT: Joi.number().default(3002),

  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().required(),
  REDIS_PASSWORD: Joi.string().allow('').default(''),

  POSTGRES_HOST: Joi.string().required(),
  POSTGRES_PORT: Joi.number().required(),
  POSTGRES_USER: Joi.string().required(),
  POSTGRES_PASSWORD: Joi.string().required(),
  POSTGRES_DB: Joi.string().required(),

  MAIL_FROM: Joi.string().email().default('noreply@example.com'),
  MAILGUN_URL: Joi.string().uri().default('https://api.mailgun.net'),
  MAILGUN_DOMAIN: Joi.string().required(),
  MAILGUN_SENDING_KEY: Joi.string().required(),
});
