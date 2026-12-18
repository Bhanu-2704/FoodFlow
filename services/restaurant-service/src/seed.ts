import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const restaurants = [
  [
    "01-pizza",
    "Forno Pizza",
    "Italian",
    "Wood-fired pizzas and handmade pasta",
    "12 Church Street",
    [
      ["Margherita", "Fresh basil, mozzarella and tomato", 329],
      ["Mushroom Bianca", "White sauce, mushrooms and garlic", 399],
      ["Penne Arrabbiata", "Penne in spicy tomato sauce", 279],
      ["Garlic bread", "Herbed butter and parmesan", 149],
    ],
  ],
  [
    "02-indian",
    "Spice Garden",
    "North Indian",
    "Slow-cooked curries and tandoori favourites",
    "24 MG Road",
    [
      ["Butter chicken", "Tandoori chicken in tomato gravy", 349],
      ["Paneer tikka", "Spiced cottage cheese and peppers", 289],
      ["Dal makhani", "Black lentils simmered overnight", 249],
      ["Butter naan", "Fresh from the tandoor", 65],
    ],
  ],
  [
    "03-burger",
    "Bun & Co.",
    "Burgers",
    "Toasted buns, crispy patties and fries",
    "8 Brigade Road",
    [
      ["Classic cheeseburger", "Grilled chicken, cheddar and pickles", 239],
      ["Garden burger", "Potato patty and house slaw", 199],
      ["Hot honey chicken", "Crispy chicken and chilli honey", 269],
      ["Seasoned fries", "Paprika and sea salt", 119],
    ],
  ],
  [
    "04-asian",
    "Noodle House",
    "Asian",
    "Wok-tossed noodles and dumplings",
    "5 Museum Road",
    [
      ["Chilli garlic noodles", "Spring onions and crunchy vegetables", 219],
      ["Chicken ramen", "Soy broth, egg and roasted chicken", 349],
      ["Thai basil rice", "Jasmine rice and tofu", 259],
      ["Veg dumplings", "Steamed with ginger dip", 179],
    ],
  ],
  [
    "05-south",
    "Dosa Corner",
    "South Indian",
    "Crisp dosas, idlis and filter coffee",
    "16 Residency Road",
    [
      ["Masala dosa", "Potato masala, sambar and chutney", 149],
      ["Podi idli", "Ghee and lentil spice powder", 129],
      ["Onion uttapam", "Onions, chillies and coriander", 159],
      ["Filter coffee", "Chicory blend with hot milk", 69],
    ],
  ],
] as const;
async function seed() {
  for (const [
    index,
    [id, name, cuisine, description, address, items],
  ] of restaurants.entries()) {
    await db.restaurant.upsert({
      where: { id },
      update: {},
      create: {
        id,
        name,
        cuisine,
        description,
        address: address + ", Bengaluru",
        latitude: 12.97 + index * 0.001,
        longitude: 77.6,
        menu: {
          create: items.map(([name, description, price], i) => ({
            id: id + "-" + i,
            name,
            description,
            priceInPaise: price * 100,
            category: i === 3 ? "Extras" : "Mains",
          })),
        },
      },
    });
  }
}
seed().finally(() => db.$disconnect());
