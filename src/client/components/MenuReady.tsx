import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  MENU_AVAILABILITY_POLL_MS,
} from "../../shared/constants";
import type { ResolvedModifier } from "../../shared/pricing";
import type { MenuItem, MenuResponse } from "../lib/api";
import { fetchMenuAvailability } from "../lib/api";
import { pollingFailures, scheduledQuery, usePageVisible } from "../lib/polling";
import { ActiveOrderBanner } from "./ActiveOrderBanner";
import { CartDrawer } from "../components/CartDrawer";
import { CategoryTabs } from "../components/CategoryTabs";
import { FloatingCartBar } from "../components/FloatingCartBar";
import { MenuCard } from "../components/MenuCard";
import { MenuHeader } from "../components/MenuHeader";
import { ModifierSheet } from "../components/ModifierSheet";
import { useScrollSpy } from "../lib/useScrollSpy";
import { CartProvider } from "../stores/CartProvider";
import { useCart } from "../stores/cartContext";

/** Tinggi header + tab sticky; dipakai untuk scroll-spy dan scroll-margin. */
const STICKY_OFFSET = 136;

type MenuReadyProps = {
  menu: MenuResponse;
  onRetry?: () => void;
};

type SheetSelection = {
  itemId: string;
  categorySlug: string;
};

type CartMessage = {
  text: string;
  tone: "success" | "warning";
};

function CartToast({ message }: { message: CartMessage }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-[480px] px-4">
      <p
        role="status"
        className={`rounded-xl border px-4 py-2.5 text-center text-sm font-semibold shadow-lg ${
          message.tone === "warning"
            ? "border-amber-warning/30 bg-[#FBF3E3] text-[#7A5518]"
            : "border-ink/10 bg-ink text-white"
        }`}
      >
        {message.text}
      </p>
    </div>
  );
}

function MenuContent({ menu, onRetry }: MenuReadyProps) {
  const addLine = useCart((state) => state.addLine);
  const [sheetSelection, setSheetSelection] = useState<SheetSelection | null>(
    null,
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [cartMessage, setCartMessage] = useState<CartMessage | null>(null);

  useEffect(() => {
    if (!cartMessage) return;

    const timeout = window.setTimeout(() => setCartMessage(null), 3_000);
    return () => window.clearTimeout(timeout);
  }, [cartMessage]);

  const visible = usePageVisible();
  const client = useQueryClient();
  const availabilityKey = ["menu-availability", menu.table.qrToken];
  const availabilityQuery = useQuery(scheduledQuery({
    key: availabilityKey,
    request: (signal) => fetchMenuAvailability(menu.table.qrToken, signal),
    interval: MENU_AVAILABILITY_POLL_MS,
    visible,
    refetchOnReconnect: true,
  }));

  async function checkAvailability() {
    const { data } = await availabilityQuery.refetch({ cancelRefetch: false, throwOnError: true });
    return data?.items.filter(({ isAvailable }) => !isAvailable).map(({ id }) => id) ?? [];
  }

  const items = useMemo(() => {
    const availability = new Map(
      (availabilityQuery.data?.items ?? []).map((item) => [
        item.id,
        item.isAvailable,
      ]),
    );

    return menu.items.map((item) =>
      availability.has(item.id)
        ? { ...item, isAvailable: availability.get(item.id) === true }
        : item,
    );
  }, [menu.items, availabilityQuery.data]);

  const groups = useMemo(
    () =>
      menu.categories
        .map((category) => ({
          category,
          items: items.filter((item) => item.categoryId === category.id),
        }))
        .filter((group) => group.items.length > 0),
    [menu.categories, items],
  );

  const unavailableItemIds = useMemo(
    () =>
      new Set(
        items
          .filter((item) => !item.isAvailable)
          .map((item) => item.id),
      ),
    [items],
  );

  const sheetItem = useMemo(
    () =>
      sheetSelection
        ? (items.find((item) => item.id === sheetSelection.itemId) ?? null)
        : null,
    [items, sheetSelection],
  );

  const activeSlug = useScrollSpy(
    groups.map((group) => group.category.slug),
    STICKY_OFFSET,
  );

  const disconnected = availabilityQuery.isError && pollingFailures(client, availabilityKey) >= 2;

  function handleSelect(item: MenuItem, categorySlug: string) {
    if (!item.isAvailable) return;

    if (item.modifiers.length > 0) {
      setSheetSelection({ itemId: item.id, categorySlug });
      return;
    }

    const result = addLine({
      menuItemId: item.id,
      name: item.name,
      imageUrl: item.imageUrl,
      categorySlug,
      basePrice: item.price,
      quantity: 1,
      modifiers: [],
    });

    if (result === "max-lines") {
      setCartMessage({
        text: `Maksimal ${MAX_CART_LINES} baris per pesanan. Hapus satu baris dulu.`,
        tone: "warning",
      });
      return;
    }

    if (result === "max-quantity") {
      setCartMessage({
        text: `Jumlah maksimal ${MAX_LINE_QUANTITY} per baris.`,
        tone: "warning",
      });
      return;
    }

    setCartMessage({
      text: `${item.name} ditambahkan ke keranjang.`,
      tone: "success",
    });
  }

  function handleSheetAdd(
    modifiers: ResolvedModifier[],
    quantity: number,
  ) {
    if (!sheetItem || !sheetSelection) return;

    if (!sheetItem.isAvailable) {
      setSheetSelection(null);
      setCartMessage({
        text: "Menu ini baru saja habis. Silakan pilih menu lain.",
        tone: "warning",
      });
      return;
    }

    const { categorySlug } = sheetSelection;
    const result = addLine({
      menuItemId: sheetItem.id,
      name: sheetItem.name,
      imageUrl: sheetItem.imageUrl,
      categorySlug,
      basePrice: sheetItem.price,
      quantity,
      modifiers,
    });

    setSheetSelection(null);

    if (result === "max-lines") {
      setCartMessage({
        text: `Maksimal ${MAX_CART_LINES} baris per pesanan. Hapus satu baris dulu.`,
        tone: "warning",
      });
      return;
    }

    if (result === "max-quantity") {
      setCartMessage({
        text: `Jumlah maksimal ${MAX_LINE_QUANTITY} per baris.`,
        tone: "warning",
      });
      return;
    }

    setCartMessage({
      text: `${quantity}× ${sheetItem.name} ditambahkan ke keranjang.`,
      tone: "success",
    });
  }

  function handleOpenCart() {
    setCartOpen(true);
    void availabilityQuery.refetch({ cancelRefetch: false });
  }

  return (
    <div className="min-h-dvh bg-washi">
      <MenuHeader tableNumber={menu.table.tableNumber}>
        <CategoryTabs
          categories={groups.map((group) => group.category)}
          activeSlug={activeSlug}
        />
      </MenuHeader>

      <main className="mx-auto max-w-[480px] px-4 pt-4 pb-32">
        <ActiveOrderBanner qrToken={menu.table.qrToken} menuDisconnected={disconnected} />

        {groups.length === 0 ? (
          <section className="rounded-3xl border border-warm-border bg-surface p-8 text-center">
            <span aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-2xl bg-washi text-2xl">🍽️</span>
            <h2 className="mt-4 text-lg font-bold text-ink">Menu belum tersedia</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Belum ada menu yang bisa dipesan saat ini. Silakan coba lagi atau panggil staf.
            </p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-vermilion px-6 text-sm font-bold text-white hover:bg-[#bf2f18] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
              >
                Coba Lagi
              </button>
            ) : null}
          </section>
        ) : groups.map((group) => (
          <section
            key={group.category.id}
            id={`category-${group.category.slug}`}
            aria-labelledby={`heading-${group.category.slug}`}
            className="scroll-mt-[136px] pb-6 last:pb-0"
          >
            <h2
              id={`heading-${group.category.slug}`}
              className="mb-3 text-lg font-bold tracking-tight text-ink"
            >
              {group.category.name}
            </h2>

            <div className="space-y-3">
              {group.items.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  categorySlug={group.category.slug}
                  onSelect={(selectedItem) =>
                    handleSelect(selectedItem, group.category.slug)
                  }
                />
              ))}
            </div>
          </section>
        ))}
      </main>

      <FloatingCartBar onOpen={handleOpenCart} />

      <CartDrawer
        qrToken={menu.table.qrToken}
        checkAvailability={checkAvailability}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        unavailableItemIds={unavailableItemIds}
      />

      {sheetItem && sheetSelection ? (
        <ModifierSheet
          item={sheetItem}
          categorySlug={sheetSelection.categorySlug}
          onClose={() => setSheetSelection(null)}
          onAdd={handleSheetAdd}
        />
      ) : null}

      {cartMessage ? <CartToast message={cartMessage} /> : null}
    </div>
  );
}

function MenuReady({ menu, onRetry }: MenuReadyProps) {
  return (
    <CartProvider key={menu.table.qrToken} qrToken={menu.table.qrToken}>
      <MenuContent menu={menu} onRetry={onRetry} />
    </CartProvider>
  );
}

export default MenuReady;
