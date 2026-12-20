import { prisma } from "@/lib/prisma";
import { hashPassword, needsPasswordRehash, verifyPassword } from "@/lib/crypto";

export async function verifyAndRehashPassword(userId: string, password: string, storedHash: string) {
  if (!(await verifyPassword(password, storedHash))) {
    return false;
  }

  if (needsPasswordRehash(storedHash)) {
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(password) }
    });
  }

  return true;
}
