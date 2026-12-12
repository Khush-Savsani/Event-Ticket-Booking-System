import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Sequelize } from 'sequelize-typescript';
import { Otp } from '@/database/models/otp.model.js';
import { UserSession } from '@/database/models/user-session.model.js';
import { User } from '@/database/models/user.model.js';
import { seedAdminUser } from '@/database/seeds/admin.seed.js';

async function run(): Promise<void> {
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }

  const host = process.env.DB_HOST;
  const port = Number(process.env.DB_PORT);
  const username = process.env.DB_USERNAME;
  const password = process.env.DB_PASSWORD;
  const database = process.env.DB_NAME;

  if (!host || !Number.isInteger(port) || port <= 0 || !username || !password || !database) {
    throw new Error(
      'Missing or invalid PostgreSQL configuration (DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_NAME).',
    );
  }

  const sequelize = new Sequelize({
    dialect: 'postgres',
    host,
    port,
    username,
    password,
    database,
    models: [User, Otp, UserSession],
    logging: false,
  });

  try {
    await sequelize.authenticate();
    const result = await seedAdminUser(User, sequelize, {
      ADMIN_SEED_NAME: process.env.ADMIN_SEED_NAME,
      ADMIN_SEED_EMAIL: process.env.ADMIN_SEED_EMAIL,
      ADMIN_SEED_PASSWORD: process.env.ADMIN_SEED_PASSWORD,
    });
    console.log(result.message);
  } finally {
    await sequelize.close();
  }
}

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown seed error';
  console.error(`Admin seed failed: ${message}`);
  process.exitCode = 1;
});
