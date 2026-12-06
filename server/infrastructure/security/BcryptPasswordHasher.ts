import bcrypt from 'bcryptjs';
import { IPasswordHasher } from '../../domain/interfaces/IPasswordHasher';
import { User } from '../../domain/entities/User';
import { getBcryptRounds } from '../../config/index';

export class BcryptPasswordHasher implements IPasswordHasher {
  private readonly saltRounds: number;

  constructor(saltRounds: number = getBcryptRounds()) {
    if (isNaN(saltRounds) || saltRounds < 10 || saltRounds > 14) {
      throw new Error(`Invalid BCRYPT_ROUNDS: ${saltRounds}. Must be between 10 and 14.`);
    }
    this.saltRounds = saltRounds;
  }

  async hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.saltRounds);
  }

  async compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}

export const defaultPasswordHasher = new BcryptPasswordHasher();
User.setDefaultHasher(defaultPasswordHasher);
