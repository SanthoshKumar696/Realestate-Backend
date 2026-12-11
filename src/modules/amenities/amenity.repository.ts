import { prisma } from "../../config/database";

export const amenityRepository = {
  list(search?: string) {
    return prisma.amenity.findMany({
      where: {
        isActive: true,
        name: search ? { contains: search, mode: "insensitive" } : undefined,
      },
      select: { id: true, slug: true, name: true },
      orderBy: { name: "asc" },
    });
  },
};
