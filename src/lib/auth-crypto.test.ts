import { pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashPassword, needsPasswordRehash, verifyPassword } from "@/lib/crypto";
import { hashVerificationToken } from "@/lib/email-verification";

describe("crypto password hashing", () => {
  it("hashes new passwords with Argon2id and verifies them", async () => {
    const pwd = "mySecurePassword123";
    const hashed = await hashPassword(pwd);
    expect(hashed).toMatch(/^\$argon2id\$/);
    expect(needsPasswordRehash(hashed)).toBe(false);
    expect(await verifyPassword(pwd, hashed)).toBe(true);
    expect(await verifyPassword("wrongPassword", hashed)).toBe(false);
  });

  it("verifies existing PBKDF2 hashes so they can be upgraded at login", async () => {
    const password = "legacy-password";
    const salt = "0123456789abcdef0123456789abcdef";
    const digest = pbkdf2Sync(password, salt, 1_000, 64, "sha512").toString("hex");

    expect(needsPasswordRehash(`${salt}:${digest}`)).toBe(true);
    expect(await verifyPassword(password, `${salt}:${digest}`)).toBe(true);
    expect(await verifyPassword("wrong-password", `${salt}:${digest}`)).toBe(false);
  });
});

describe("verification token hashing", () => {
  it("should hash verification tokens before storage", () => {
    const token = "verification-token";
    const hashed = hashVerificationToken(token);
    expect(hashed).not.toBe(token);
    expect(hashed).toHaveLength(64);
  });
});
