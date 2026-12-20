import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const secret = process.env.AUTH_SECRET;
if (!secret) {
  throw new Error("AUTH_SECRET must be configured.");
}
const ENCRYPTION_KEY = createHash("sha256").update(secret).digest(); // Ensure exactly 32 bytes
const IV_LENGTH = 12; // Recommended length for AES-GCM

/**
 * Encrypts a session payload using AES-256-GCM.
 * Returns a colon-separated string: iv:ciphertext:tag
 */
export function encryptSession(payload: unknown): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  
  let encrypted = cipher.update(JSON.stringify(payload), "utf8", "hex");
  encrypted += cipher.final("hex");
  
  const tag = cipher.getAuthTag().toString("hex");
  
  return `${iv.toString("hex")}:${encrypted}:${tag}`;
}

/**
 * Decrypts and verifies a token using AES-256-GCM.
 * Returns the decrypted payload, or null if invalid or tampered with.
 */
export function decryptSession<T>(token: string): T | null {
  try {
    const parts = token.split(":");
    if (parts.length !== 3) return null;
    
    const [ivHex, encryptedHex, tagHex] = parts;
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    
    const decipher = createDecipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encryptedHex, "hex", "utf8");
    decrypted += decipher.final("utf8");
    
    return JSON.parse(decrypted) as T;
  } catch {
    return null;
  }
}
