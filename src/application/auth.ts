import { publicUser } from '../domain/entities.js';
import type { User } from '../domain/entities.js';
import { ApplicationError } from '../domain/errors.js';
import type { UserRepository } from '../domain/repositories.js';
import type { PasswordHasher, TokenIssuer } from './security.js';

export interface Credentials { email: string; password: string }

function authResult(user: User, tokens: TokenIssuer) {
  return { user: publicUser(user), accessToken: tokens.issue(user.id), tokenType: 'Bearer' as const, expiresIn: 3600 };
}

export class RegisterUser {
  constructor(private users: UserRepository, private passwords: PasswordHasher, private tokens: TokenIssuer) {}

  async execute(input: Credentials) {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) throw new ApplicationError('EMAIL_CONFLICT');
    const passwordHash = await this.passwords.hash(input.password);
    const user = await this.users.create({ email, passwordHash });
    return authResult(user, this.tokens);
  }
}

export class LoginUser {
  constructor(private users: UserRepository, private passwords: PasswordHasher, private tokens: TokenIssuer) {}

  async execute(input: Credentials) {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    if (!user || !await this.passwords.verify(input.password, user.passwordHash)) {
      throw new ApplicationError('UNAUTHORIZED');
    }
    return authResult(user, this.tokens);
  }
}

export class GetCurrentUser {
  constructor(private users: UserRepository) {}

  async execute(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new ApplicationError('UNAUTHORIZED');
    return publicUser(user);
  }
}
