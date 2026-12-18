import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const names = [
  "Aarav Patel",
  "Diya Rao",
  "Kabir Singh",
  "Meera Shah",
  "Arjun Kumar",
  "Anika Das",
  "Dev Sharma",
  "Sara Khan",
];
db.rider
  .createMany({
    data: names.map((name, i) => ({
      id: "rider-" + (i + 1),
      name,
      phone: "000000000" + i,
      latitude: 12.97 + i * 0.002,
      longitude: 77.59 + i * 0.003,
    })),
    skipDuplicates: true,
  })
  .finally(() => db.$disconnect());
