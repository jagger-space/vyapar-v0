import { create } from "zustand";
import { persist } from "zustand/middleware";

const normalizeProduct = (product) => ({
  id: product.id,
  name: product.name,
  sku: product.sku,
  unit_price: Number(product.unit_price),
  stock_qty: Number(product.stock_qty),
  reorder_level: Number(product.reorder_level),
});

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product) => {
        const normalized = normalizeProduct(product);
        const existing = get().items.find((item) => item.id === product.id);

        if (normalized.stock_qty <= 0 || (existing && existing.quantity >= normalized.stock_qty)) {
          return false;
        }

        set((state) => ({
          items: existing
            ? state.items.map((item) =>
                item.id === product.id
                  ? { ...normalized, quantity: item.quantity + 1 }
                  : item,
              )
            : [...state.items, { ...normalized, quantity: 1 }],
        }));
        return true;
      },

      increaseQuantity: (productId) => {
        const item = get().items.find((entry) => entry.id === productId);
        if (!item || item.quantity >= item.stock_qty) {
          return false;
        }

        set((state) => ({
          items: state.items.map((entry) =>
            entry.id === productId
              ? { ...entry, quantity: entry.quantity + 1 }
              : entry,
          ),
        }));
        return true;
      },

      decreaseQuantity: (productId) => {
        set((state) => ({
          items: state.items
            .map((item) =>
              item.id === productId
                ? { ...item, quantity: item.quantity - 1 }
                : item,
            )
            .filter((item) => item.quantity > 0),
        }));
      },

      removeItem: (productId) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== productId),
        }));
      },

      clearCart: () => set({ items: [] }),
    }),
    {
      name: "pos_cart",
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
