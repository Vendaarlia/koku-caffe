import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { StoreApi } from "zustand";
import type { CartState } from "./cartStore";

export const CartStoreContext = createContext<StoreApi<CartState> | null>(
  null,
);

export function useCart<T>(selector: (state: CartState) => T): T {
  const store = useContext(CartStoreContext);

  if (!store) {
    throw new Error("useCart harus dipakai di dalam CartProvider.");
  }

  return useStore(store, selector);
}

export function useCartApi(): StoreApi<CartState> {
  const store = useContext(CartStoreContext);

  if (!store) {
    throw new Error("useCartApi harus dipakai di dalam CartProvider.");
  }

  return store;
}
