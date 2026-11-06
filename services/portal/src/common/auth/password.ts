import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 10;
const UNKNOWN_USER_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  return bcrypt.compare(password, hash ?? UNKNOWN_USER_HASH);
}
