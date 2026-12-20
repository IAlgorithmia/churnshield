import { prisma } from "@/lib/prisma";

export async function findCustomer(organizationId: string, customerId: string) {
  return prisma.customer.findFirst({
    where: { id: customerId, organizationId }
  });
}

export async function findUser(organizationId: string, userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, organizationId }
  });
}

export async function listOrgUsers(organizationId: string) {
  return prisma.user.findMany({
    where: { organizationId },
    orderBy: { name: "asc" }
  });
}
