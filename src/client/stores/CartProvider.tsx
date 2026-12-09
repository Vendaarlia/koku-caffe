import { useMemo, type ReactNode } from "react";
import { CartStoreContext } from "./cartContext";
import { createCartStore } from "./cartStore";

type CartProviderProps = {
  qrToken: string;
  children: ReactNode;
};

export function CartProvider({ qrToken, children }: CartProviderProps) {
  const store = useMemo(() => createCartStore(qrToken), [qrToken]);

  return (
    <CartStoreContext.Provider value={store}>
      {children}
    </CartStoreContext.Provider>
  );
}
