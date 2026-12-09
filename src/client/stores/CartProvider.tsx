import { useEffect, useMemo, type ReactNode } from "react";
import { CartStoreContext } from "./cartContext";
import { cartStorageKey, createCartStore } from "./cartStore";

type CartProviderProps = {
  qrToken: string;
  children: ReactNode;
};

export function CartProvider({ qrToken, children }: CartProviderProps) {
  const store = useMemo(() => createCartStore(qrToken), [qrToken]);
  useEffect(() => {
    const key = cartStorageKey(qrToken);
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) void store.persist?.rehydrate();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [qrToken, store]);

  return (
    <CartStoreContext.Provider value={store}>
      {children}
    </CartStoreContext.Provider>
  );
}
