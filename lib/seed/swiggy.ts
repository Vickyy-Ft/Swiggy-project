import type { Coupon, MenuCategory, MenuItem, Restaurant, Slot } from "@/lib/types";

/** Fictional campus + fictional restaurants. Not real Swiggy listings. */
export const CAMPUS = {
  name: "Kaveri Institute of Technology",
  addressId: "campus-kaveri-01",
  area: "Vidya Nagar",
} as const;

type RestaurantSpec = Omit<Restaurant, "cuisines"> & { cuisines: string[] };

const RESTAURANTS: Restaurant[] = [
  { id: "r-rolls-co", name: "Rolls & Co.", area: "Gate 2", cuisines: ["Rolls", "North Indian"], rating: 4.5, etaMin: 22, isVegOnly: false },
  { id: "r-bowl-theory", name: "Bowl Theory", area: "Library Road", cuisines: ["Protein Bowls", "Healthy"], rating: 4.4, etaMin: 26, isVegOnly: false },
  { id: "r-biryani-bunker", name: "Biryani Bunker", area: "Hostel Circle", cuisines: ["Biryani", "Mughlai"], rating: 4.3, etaMin: 32, isVegOnly: false },
  { id: "r-ammas-tiffin", name: "Amma's Tiffin Room", area: "Main Gate", cuisines: ["South Indian", "Tiffins"], rating: 4.6, etaMin: 18, isVegOnly: true },
  { id: "r-wrap-room", name: "The Wrap Room", area: "Gate 2", cuisines: ["Wraps", "Fast Food"], rating: 4.2, etaMin: 24, isVegOnly: false },
  { id: "r-protein-point", name: "Protein Point", area: "Sports Complex", cuisines: ["Protein Bowls", "Healthy"], rating: 4.3, etaMin: 28, isVegOnly: false },
  { id: "r-chai-samosa", name: "Chai & Samosa Stop", area: "Hostel Circle", cuisines: ["Snacks", "Street Food"], rating: 4.0, etaMin: 15, isVegOnly: true },
  { id: "r-namma-mess", name: "Namma Mess Express", area: "Main Gate", cuisines: ["Home Style", "Meals"], rating: 4.1, etaMin: 20, isVegOnly: false },
  { id: "r-momo-corner", name: "Momo Corner", area: "Gate 2", cuisines: ["Momos", "Tibetan"], rating: 4.2, etaMin: 23, isVegOnly: false },
  { id: "r-punjabi-rasoi", name: "Punjabi Rasoi", area: "Library Road", cuisines: ["North Indian", "Curries"], rating: 4.3, etaMin: 30, isVegOnly: false },
] satisfies RestaurantSpec[];

const byId = new Map(RESTAURANTS.map((restaurant) => [restaurant.id, restaurant]));

interface ItemSpec {
  id: string;
  name: string;
  restaurantId: string;
  category: MenuCategory;
  price: number;
  isVeg: boolean;
  proteinG: number;
  rating: number;
  slots: Slot[];
  desc?: string;
  tags?: string[];
}

const SPECS: ItemSpec[] = [
  // Rolls & Co.
  { id: "butter-chicken-roll", name: "Butter Chicken Roll", restaurantId: "r-rolls-co", category: "rolls", price: 109, isVeg: false, proteinG: 26, rating: 4.7, slots: ["lunch", "snacks", "dinner"], desc: "Charred chicken tikka, onion and mint chutney in a flaky paratha." },
  { id: "chicken-tikka-roll", name: "Chicken Tikka Roll", restaurantId: "r-rolls-co", category: "rolls", price: 119, isVeg: false, proteinG: 27, rating: 4.5, slots: ["lunch", "dinner"] },
  { id: "paneer-tikka-roll", name: "Paneer Tikka Roll", restaurantId: "r-rolls-co", category: "rolls", price: 99, isVeg: true, proteinG: 21, rating: 4.4, slots: ["lunch", "snacks", "dinner"] },
  { id: "double-egg-roll", name: "Double Egg Roll", restaurantId: "r-rolls-co", category: "rolls", price: 79, isVeg: false, proteinG: 15, rating: 4.3, slots: ["breakfast", "snacks", "dinner"] },
  { id: "aloo-pyaaz-roll", name: "Aloo Pyaaz Roll", restaurantId: "r-rolls-co", category: "rolls", price: 69, isVeg: true, proteinG: 8, rating: 4.0, slots: ["snacks", "dinner"] },
  { id: "seekh-kebab-roll", name: "Seekh Kebab Roll", restaurantId: "r-rolls-co", category: "rolls", price: 129, isVeg: false, proteinG: 28, rating: 4.5, slots: ["lunch", "dinner"] },
  { id: "soya-chaap-roll", name: "Soya Chaap Roll", restaurantId: "r-rolls-co", category: "rolls", price: 95, isVeg: true, proteinG: 20, rating: 4.2, slots: ["lunch", "dinner"] },

  // Bowl Theory
  { id: "grilled-chicken-bowl", name: "Grilled Chicken Protein Bowl", restaurantId: "r-bowl-theory", category: "protein-bowls", price: 149, isVeg: false, proteinG: 42, rating: 4.5, slots: ["lunch", "dinner"], desc: "Grilled chicken, brown rice, rajma and charred veggies." },
  { id: "paneer-quinoa-bowl", name: "Paneer Quinoa Bowl", restaurantId: "r-bowl-theory", category: "protein-bowls", price: 139, isVeg: true, proteinG: 31, rating: 4.4, slots: ["lunch", "dinner"] },
  { id: "rajma-brown-rice-bowl", name: "Rajma Brown Rice Bowl", restaurantId: "r-bowl-theory", category: "protein-bowls", price: 109, isVeg: true, proteinG: 19, rating: 4.2, slots: ["lunch", "dinner"] },
  { id: "sprout-chaat-bowl", name: "Sprout Chaat Bowl", restaurantId: "r-bowl-theory", category: "protein-bowls", price: 89, isVeg: true, proteinG: 16, rating: 4.1, slots: ["snacks", "dinner"] },
  { id: "egg-curry-bowl", name: "Egg Curry Rice Bowl", restaurantId: "r-bowl-theory", category: "protein-bowls", price: 99, isVeg: false, proteinG: 20, rating: 4.2, slots: ["lunch", "dinner"] },
  { id: "tofu-teriyaki-bowl", name: "Tofu Teriyaki Bowl", restaurantId: "r-bowl-theory", category: "protein-bowls", price: 159, isVeg: true, proteinG: 28, rating: 4.3, slots: ["dinner"] },

  // Biryani Bunker
  { id: "chicken-dum-biryani", name: "Chicken Dum Biryani", restaurantId: "r-biryani-bunker", category: "biryani", price: 139, isVeg: false, proteinG: 32, rating: 4.4, slots: ["lunch", "dinner"] },
  { id: "veg-dum-biryani", name: "Veg Dum Biryani", restaurantId: "r-biryani-bunker", category: "biryani", price: 109, isVeg: true, proteinG: 14, rating: 4.0, slots: ["lunch", "dinner"] },
  { id: "egg-biryani", name: "Egg Biryani", restaurantId: "r-biryani-bunker", category: "biryani", price: 99, isVeg: false, proteinG: 18, rating: 4.1, slots: ["lunch", "dinner"] },
  { id: "paneer-tikka-biryani", name: "Paneer Tikka Biryani", restaurantId: "r-biryani-bunker", category: "biryani", price: 129, isVeg: true, proteinG: 22, rating: 4.2, slots: ["lunch", "dinner"] },
  { id: "double-chicken-biryani", name: "Double Chicken Biryani", restaurantId: "r-biryani-bunker", category: "biryani", price: 179, isVeg: false, proteinG: 45, rating: 4.5, slots: ["dinner"] },
  { id: "chicken-65", name: "Chicken 65", restaurantId: "r-biryani-bunker", category: "snacks", price: 119, isVeg: false, proteinG: 24, rating: 4.3, slots: ["snacks", "dinner"] },

  // Amma's Tiffin Room (pure veg)
  { id: "ghee-masala-dosa", name: "Ghee Masala Dosa", restaurantId: "r-ammas-tiffin", category: "south-indian", price: 89, isVeg: true, proteinG: 11, rating: 4.6, slots: ["breakfast", "snacks", "dinner"], desc: "Crisp ghee-roasted dosa with potato masala, sambar and chutney." },
  { id: "ghee-podi-dosa", name: "Ghee Podi Dosa", restaurantId: "r-ammas-tiffin", category: "south-indian", price: 99, isVeg: true, proteinG: 10, rating: 4.5, slots: ["breakfast", "dinner"] },
  { id: "idli-vada-combo", name: "Idli Vada Combo", restaurantId: "r-ammas-tiffin", category: "south-indian", price: 79, isVeg: true, proteinG: 12, rating: 4.4, slots: ["breakfast", "snacks"] },
  { id: "mini-tiffin-box", name: "Mini Tiffin Box", restaurantId: "r-ammas-tiffin", category: "south-indian", price: 119, isVeg: true, proteinG: 15, rating: 4.5, slots: ["breakfast", "dinner"] },
  { id: "ven-pongal", name: "Ven Pongal", restaurantId: "r-ammas-tiffin", category: "south-indian", price: 79, isVeg: true, proteinG: 10, rating: 4.3, slots: ["breakfast", "dinner"] },
  { id: "curd-rice-bowl", name: "Curd Rice Bowl", restaurantId: "r-ammas-tiffin", category: "south-indian", price: 69, isVeg: true, proteinG: 8, rating: 4.1, slots: ["lunch", "dinner"] },

  // The Wrap Room
  { id: "crispy-chicken-wrap", name: "Crispy Chicken Wrap", restaurantId: "r-wrap-room", category: "wraps", price: 119, isVeg: false, proteinG: 28, rating: 4.4, slots: ["lunch", "dinner"] },
  { id: "peri-peri-paneer-wrap", name: "Peri Peri Paneer Wrap", restaurantId: "r-wrap-room", category: "wraps", price: 109, isVeg: true, proteinG: 23, rating: 4.3, slots: ["lunch", "dinner"] },
  { id: "falafel-hummus-wrap", name: "Falafel Hummus Wrap", restaurantId: "r-wrap-room", category: "wraps", price: 99, isVeg: true, proteinG: 17, rating: 4.2, slots: ["lunch", "dinner"] },
  { id: "corn-spinach-wrap", name: "Corn & Spinach Wrap", restaurantId: "r-wrap-room", category: "wraps", price: 89, isVeg: true, proteinG: 12, rating: 4.0, slots: ["snacks", "dinner"] },
  { id: "egg-bhurji-wrap", name: "Egg Bhurji Wrap", restaurantId: "r-wrap-room", category: "wraps", price: 85, isVeg: false, proteinG: 16, rating: 4.1, slots: ["breakfast", "dinner"] },
  { id: "mutton-keema-wrap", name: "Mutton Keema Wrap", restaurantId: "r-wrap-room", category: "wraps", price: 169, isVeg: false, proteinG: 32, rating: 4.5, slots: ["dinner"] },

  // Protein Point
  { id: "chicken-steak-bowl", name: "Chicken Steak Bowl", restaurantId: "r-protein-point", category: "protein-bowls", price: 199, isVeg: false, proteinG: 48, rating: 4.4, slots: ["dinner"] },
  { id: "paneer-bhurji-bowl", name: "High-Protein Paneer Bhurji Bowl", restaurantId: "r-protein-point", category: "protein-bowls", price: 129, isVeg: true, proteinG: 27, rating: 4.3, slots: ["breakfast", "dinner"] },
  { id: "egg-white-bhurji-bowl", name: "Egg White Bhurji Bowl", restaurantId: "r-protein-point", category: "protein-bowls", price: 99, isVeg: false, proteinG: 24, rating: 4.2, slots: ["breakfast", "lunch", "dinner"] },
  { id: "soya-keema-bowl", name: "Soya Keema Bowl", restaurantId: "r-protein-point", category: "protein-bowls", price: 119, isVeg: true, proteinG: 28, rating: 4.1, slots: ["lunch", "dinner"] },
  { id: "peanut-chaat", name: "Peanut Chaat", restaurantId: "r-protein-point", category: "snacks", price: 69, isVeg: true, proteinG: 14, rating: 4.0, slots: ["snacks"] },
  { id: "chicken-clear-soup", name: "Chicken Clear Soup", restaurantId: "r-protein-point", category: "snacks", price: 89, isVeg: false, proteinG: 18, rating: 4.0, slots: ["snacks", "dinner"] },

  // Chai & Samosa Stop (pure veg)
  { id: "samosa-chai-combo", name: "Samosa Chai Combo", restaurantId: "r-chai-samosa", category: "snacks", price: 69, isVeg: true, proteinG: 7, rating: 4.2, slots: ["snacks"] },
  { id: "bhel-puri", name: "Bhel Puri", restaurantId: "r-chai-samosa", category: "snacks", price: 79, isVeg: true, proteinG: 9, rating: 4.0, slots: ["snacks", "dinner"] },
  { id: "pav-bhaji", name: "Pav Bhaji", restaurantId: "r-chai-samosa", category: "snacks", price: 99, isVeg: true, proteinG: 12, rating: 4.1, slots: ["snacks", "dinner"] },
  { id: "vada-pav", name: "Vada Pav", restaurantId: "r-chai-samosa", category: "snacks", price: 60, isVeg: true, proteinG: 8, rating: 4.0, slots: ["snacks"] },
  { id: "misal-pav", name: "Misal Pav", restaurantId: "r-chai-samosa", category: "snacks", price: 109, isVeg: true, proteinG: 14, rating: 4.1, slots: ["lunch", "snacks"] },
  { id: "cheese-masala-maggi", name: "Cheese Masala Maggi", restaurantId: "r-chai-samosa", category: "snacks", price: 79, isVeg: true, proteinG: 11, rating: 4.2, slots: ["snacks", "dinner"] },

  // Namma Mess Express
  { id: "mini-veg-meals-box", name: "Mini Veg Meals Box", restaurantId: "r-namma-mess", category: "north-indian", price: 119, isVeg: true, proteinG: 18, rating: 4.2, slots: ["lunch", "dinner"] },
  { id: "rasam-rice-combo", name: "Rasam Rice Combo", restaurantId: "r-namma-mess", category: "south-indian", price: 89, isVeg: true, proteinG: 10, rating: 4.0, slots: ["lunch", "dinner"] },
  { id: "chicken-meals-box", name: "Chicken Meals Box", restaurantId: "r-namma-mess", category: "north-indian", price: 149, isVeg: false, proteinG: 30, rating: 4.3, slots: ["lunch", "dinner"] },
  { id: "roti-sabzi-combo", name: "Roti Sabzi Combo", restaurantId: "r-namma-mess", category: "north-indian", price: 99, isVeg: true, proteinG: 14, rating: 4.1, slots: ["dinner"] },
  { id: "lemon-rice", name: "Lemon Rice", restaurantId: "r-namma-mess", category: "south-indian", price: 69, isVeg: true, proteinG: 7, rating: 4.0, slots: ["lunch", "snacks"] },
  { id: "curd-rice-combo", name: "Curd Rice Combo", restaurantId: "r-namma-mess", category: "south-indian", price: 79, isVeg: true, proteinG: 9, rating: 4.1, slots: ["lunch", "dinner"] },

  // Momo Corner
  { id: "steamed-veg-momos", name: "Steamed Veg Momos", restaurantId: "r-momo-corner", category: "snacks", price: 89, isVeg: true, proteinG: 12, rating: 4.2, slots: ["snacks", "dinner"] },
  { id: "pan-fried-chicken-momos", name: "Pan-Fried Chicken Momos", restaurantId: "r-momo-corner", category: "snacks", price: 119, isVeg: false, proteinG: 24, rating: 4.4, slots: ["snacks", "dinner"] },
  { id: "chilli-paneer-momos", name: "Chilli Paneer Momos", restaurantId: "r-momo-corner", category: "snacks", price: 129, isVeg: true, proteinG: 22, rating: 4.3, slots: ["dinner"] },
  { id: "chicken-thukpa-bowl", name: "Chicken Thukpa Bowl", restaurantId: "r-momo-corner", category: "snacks", price: 139, isVeg: false, proteinG: 28, rating: 4.3, slots: ["dinner"] },
  { id: "veg-thukpa-bowl", name: "Veg Thukpa Bowl", restaurantId: "r-momo-corner", category: "snacks", price: 109, isVeg: true, proteinG: 14, rating: 4.1, slots: ["dinner"] },
  { id: "tandoori-paneer-momos", name: "Tandoori Paneer Momos", restaurantId: "r-momo-corner", category: "snacks", price: 119, isVeg: true, proteinG: 20, rating: 4.2, slots: ["snacks", "dinner"] },

  // Punjabi Rasoi
  { id: "dal-makhani-rice-bowl", name: "Dal Makhani Rice Bowl", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 119, isVeg: true, proteinG: 18, rating: 4.3, slots: ["lunch", "dinner"] },
  { id: "paneer-butter-masala-roti", name: "Paneer Butter Masala + Roti", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 149, isVeg: true, proteinG: 26, rating: 4.4, slots: ["lunch", "dinner"] },
  { id: "chicken-curry-roti", name: "Home-Style Chicken Curry + Roti", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 159, isVeg: false, proteinG: 33, rating: 4.3, slots: ["lunch", "dinner"] },
  { id: "chole-kulche", name: "Chole Kulche", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 99, isVeg: true, proteinG: 16, rating: 4.2, slots: ["breakfast", "lunch", "snacks"] },
  { id: "egg-curry-roti", name: "Egg Curry + Roti", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 109, isVeg: false, proteinG: 22, rating: 4.1, slots: ["lunch", "dinner"] },
  { id: "rajma-chawal", name: "Rajma Chawal", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 99, isVeg: true, proteinG: 17, rating: 4.2, slots: ["lunch", "dinner"] },
  { id: "gulab-jamun", name: "Gulab Jamun (2 pc)", restaurantId: "r-punjabi-rasoi", category: "snacks", price: 69, isVeg: true, proteinG: 3, rating: 4.2, slots: ["dinner", "snacks"] },
  { id: "sweet-lassi", name: "Sweet Lassi", restaurantId: "r-punjabi-rasoi", category: "snacks", price: 79, isVeg: true, proteinG: 6, rating: 4.1, slots: ["lunch", "dinner"] },
  { id: "chicken-tikka-masala-rice", name: "Chicken Tikka Masala + Rice", restaurantId: "r-punjabi-rasoi", category: "north-indian", price: 189, isVeg: false, proteinG: 38, rating: 4.5, slots: ["dinner"] },
];

function buildMenuItem(spec: ItemSpec): MenuItem {
  const restaurant = byId.get(spec.restaurantId);
  if (!restaurant) throw new Error(`Unknown restaurant ${spec.restaurantId}`);
  const tags = [
    spec.category,
    ...spec.slots.map((slot) => `slot:${slot}`),
    spec.isVeg ? "veg" : "non-veg",
    ...(spec.proteinG >= 20 ? ["high-protein"] : []),
    ...(spec.tags ?? []),
  ];
  return {
    id: spec.id,
    name: spec.name,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    category: spec.category,
    price: spec.price,
    isVeg: spec.isVeg,
    proteinG: spec.proteinG,
    etaMin: restaurant.etaMin,
    rating: spec.rating,
    description:
      spec.desc ?? `${spec.name} from ${restaurant.name}, cooked to order near campus.`,
    slots: [...spec.slots],
    tags,
  };
}

export const MOCK_RESTAURANTS: Restaurant[] = RESTAURANTS;
export const MOCK_MENU_ITEMS: MenuItem[] = SPECS.map(buildMenuItem);

/** 3 sample coupons. Codes are fictional. */
export const MOCK_COUPONS: Coupon[] = [
  {
    code: "MESS50",
    title: "₹50 off your rescue",
    description: "Flat ₹50 off on food subtotal of ₹99 or more.",
    minSubtotal: 99,
    discountType: "flat",
    value: 50,
    maxDiscount: null,
  },
  {
    code: "VEG25",
    title: "25% off veg meals",
    description: "25% off up to ₹40 on fully veg carts of ₹79 or more.",
    minSubtotal: 79,
    discountType: "percent",
    value: 25,
    maxDiscount: 40,
    requiresVeg: true,
  },
  {
    code: "FREEDEL",
    title: "Free delivery",
    description: "Delivery fee (₹15) waived on food subtotal of ₹60 or more.",
    minSubtotal: 60,
    discountType: "flat",
    value: 0,
    maxDiscount: null,
    waivesDeliveryFee: true,
  },
];

export function getMockRestaurant(id: string): Restaurant | undefined {
  return byId.get(id);
}

export function getMockMenuItem(id: string): MenuItem | undefined {
  return MOCK_MENU_ITEMS.find((item) => item.id === id);
}
