import { randomBytes } from 'node:crypto'
import { buildApp } from '../../src/app.js'
import { BcryptPasswordHasher } from '../../src/infrastructure/passwords.js'
import { MemoryTasks, MemoryUsers } from '../../tests/helpers/memory.js'

// Dedicated, disposable API: no environment file or database is loaded.
const app = await buildApp({
  users: new MemoryUsers(), tasks: new MemoryTasks(),
  passwords: new BcryptPasswordHasher(), jwtSecret: randomBytes(32).toString('hex'),
})
app.get('/health', async () => ({ ok: true }))
process.once('SIGTERM', () => { void app.close() })
process.once('SIGINT', () => { void app.close() })
await app.listen({ host: '127.0.0.1', port: 3101 })
