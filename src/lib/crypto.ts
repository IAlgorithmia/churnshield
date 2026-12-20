import { pbkdf2Sync, timingSafeEqual } from "node:crypto";
import { hash, parseOptions, verify } from "@node-rs/argon2";

const ARGON2ID_ALGORITHM = 2;
const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32
} as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith("$argon2id$")) {
    try {
      return await verify(storedHash, password);
    } catch {
      return false;
    }
  }

  const [salt, expectedHash, ...extraParts] = storedHash.split(":");
  if (
    extraParts.length > 0 ||
    !salt ||
    !expectedHash ||
    !/^[\da-f]{32}$/i.test(salt) ||
    !/^[\da-f]{128}$/i.test(expectedHash)
  ) {
    return false;
  }

  const actualHash = pbkdf2Sync(password, salt, 1_000, 64, "sha512");
  return timingSafeEqual(actualHash, Buffer.from(expectedHash, "hex"));
}

export function needsPasswordRehash(storedHash: string): boolean {
  if (!storedHash.startsWith("$argon2id$")) {
    return true;
  }

  try {
    const options = parseOptions(storedHash);
    return (
      options.algorithm !== ARGON2ID_ALGORITHM ||
      options.memoryCost !== ARGON2_OPTIONS.memoryCost ||
      options.timeCost !== ARGON2_OPTIONS.timeCost ||
      options.parallelism !== ARGON2_OPTIONS.parallelism ||
      options.outputLen !== ARGON2_OPTIONS.outputLen ||
      options.saltLen < 16
    );
  } catch {
    return true;
  }
}
