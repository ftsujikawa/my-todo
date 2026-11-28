import bcrypt from 'bcrypt';
import type { PasswordHasher } from '../application/security.js';

export class BcryptPasswordHasher implements PasswordHasher {
  hash(password: string) { return bcrypt.hash(password, 12); }
  verify(password: string, hash: string) { return bcrypt.compare(password, hash); }
}
