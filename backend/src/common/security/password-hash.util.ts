import * as argon2 from 'argon2';

export function hashWithArgon2id(plainText: string): Promise<string> {
  return argon2.hash(plainText, {
    type: argon2.argon2id,
  });
}

export async function verifyArgon2Hash(hash: string, plainText: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainText);
  } catch {
    return false;
  }
}
