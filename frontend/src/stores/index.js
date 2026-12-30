import { create } from "zustand";
import { persist } from "zustand/middleware";
export const session = create(
  persist(
    (set) => ({ customer: "CUSTOMER-101", restaurant: null, update: set }),
    { name: "foodflow-demo" },
  ),
);
export const cart = create(
  persist(
    (set, get) => ({
      shop: null,
      items: [],
      clear: () => set({ shop: null, items: [] }),
      change(shop, item, delta) {
        let items = get().items;
        if (items.length && shop.id !== get().shop.id) {
          if (
            !confirm(
              "Replace your existing cart with items from " + shop.name + "?",
            )
          )
            return;
          items = [];
        }
        const existing = items.find((x) => x.id === item.id);
        const next = existing
          ? items
              .map((x) =>
                x === existing ? { ...x, quantity: x.quantity + delta } : x,
              )
              .filter((x) => x.quantity > 0)
          : [...items, { ...item, quantity: 1 }];
        set({ shop: next.length ? shop : null, items: next });
      },
    }),
    { name: "foodflow-cart" },
  ),
);
export const total = (items) =>
  items.reduce((sum, x) => sum + x.quantity * x.price_in_paise, 0);
