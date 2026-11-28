import { buildApp } from './app.js';
import { readEnvironment } from './config.js';
import { createDatabase } from './infrastructure/database.js';
import { BcryptPasswordHasher } from './infrastructure/passwords.js';
import { PrismaTaskRepository, PrismaUserRepository } from './infrastructure/repositories.js';

async function start() {
  const environment = readEnvironment(process.env);
  const database = createDatabase(environment.DATABASE_URL);
  let app: Awaited<ReturnType<typeof buildApp>> | undefined;
  try {
    await database.$connect();
    app = await buildApp({
      users: new PrismaUserRepository(database),
      tasks: new PrismaTaskRepository(database),
      passwords: new BcryptPasswordHasher(),
      jwtSecret: environment.JWT_SECRET,
      logger: true,
    });
    app.addHook('onClose', async () => { await database.$disconnect(); });
    await app.listen({ port: environment.PORT, host: environment.HOST });
  } catch {
    if (app) await app.close();
    else await database.$disconnect();
    throw new Error('Server startup failed. Check configuration and the development database.');
  }
  const runningApp = app;
  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    try { await runningApp.close(); }
    catch { process.exitCode = 1; }
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
}

start().catch(() => {
  console.error('Unable to start API. Check configuration, generated Prisma Client and the development database.');
  process.exitCode = 1;
});
