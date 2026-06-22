import * as Crypto from 'expo-crypto';

function toHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
}

export async function createPasswordSalt() {
  const bytes = await Crypto.getRandomBytesAsync(16);
  return toHex(bytes);
}

export async function hashPassword(nickName: string, password: string, salt: string) {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${nickName.trim().toLowerCase()}:${password}`,
  );
}

export async function verifyPassword(
  nickName: string,
  password: string,
  salt: string,
  expectedHash: string,
) {
  const hash = await hashPassword(nickName, password, salt);
  return hash === expectedHash;
}
