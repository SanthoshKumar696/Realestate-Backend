import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  {
    slug: "residential",
    name: "Residential",
    types: [
      ["apartment", "Apartment"],
      ["flat", "Flat"],
      ["independent-house", "Independent House"],
      ["villa", "Villa"],
      ["duplex", "Duplex"],
    ],
  },
  {
    slug: "land",
    name: "Land",
    types: [
      ["residential-plot", "Residential Plot"],
      ["approved-plot", "Approved Plot"],
      ["unapproved-plot", "Unapproved Plot"],
      ["agricultural-land", "Agricultural Land"],
      ["farm-land", "Farm Land"],
    ],
  },
  {
    slug: "commercial",
    name: "Commercial",
    types: [
      ["shop", "Shop"],
      ["office", "Office"],
      ["showroom", "Showroom"],
      ["commercial-building", "Commercial Building"],
    ],
  },
  {
    slug: "industrial",
    name: "Industrial",
    types: [
      ["factory", "Factory"],
      ["warehouse", "Warehouse"],
      ["industrial-building", "Industrial Building"],
      ["industrial-land", "Industrial Land"],
    ],
  },
] as const;

const amenities = [
  ["24-7-security", "24/7 Security"],
  ["backup-power", "Backup Power"],
  ["balcony", "Balcony"],
  ["clubhouse", "Clubhouse"],
  ["community-hall", "Community Hall"],
  ["covered-parking", "Covered Parking"],
  ["elevator", "Elevator"],
  ["garden", "Garden"],
  ["gym", "Gym"],
  ["intercom", "Intercom"],
  ["kids-play-area", "Kids' Play Area"],
  ["park", "Park"],
  ["rainwater-harvesting", "Rainwater Harvesting"],
  ["swimming-pool", "Swimming Pool"],
  ["visitor-parking", "Visitor Parking"],
  ["water-supply", "Water Supply"],
  ["wifi", "Wi-Fi"],
  ["wooden-flooring", "Wooden Flooring"],
] as const;

const seed = async (): Promise<void> => {
  for (const categoryData of categories) {
    const category = await prisma.propertyCategory.upsert({
      where: { slug: categoryData.slug },
      update: { name: categoryData.name },
      create: { slug: categoryData.slug, name: categoryData.name },
    });

    for (const [slug, name] of categoryData.types) {
      await prisma.propertyType.upsert({
        where: {
          categoryId_slug: { categoryId: category.id, slug },
        },
        update: { name },
        create: { categoryId: category.id, slug, name },
      });
    }
  }

  for (const [slug, name] of amenities) {
    await prisma.amenity.upsert({
      where: { slug },
      update: { name },
      create: { slug, name },
    });
  }
};

seed()
  .catch((error: unknown) => {
    console.error("Failed to seed property reference data:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
