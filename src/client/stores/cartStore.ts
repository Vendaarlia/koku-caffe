import { createJSONStorage, persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import {
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  MAX_NOTES_LENGTH,
} from "../../shared/constants";
import {
  computeUnitPrice,
  getModifierSignature,
  type ResolvedModifier,
} from "../../shared/pricing";

export type CartLine = {
  /** Identitas baris: menuItemId + set opsi modifier. */
  id: string;
  menuItemId: string;
  name: string;
  imageUrl: string | null;
  categorySlug: string;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  notes: string;
  modifiers: ResolvedModifier[];
  updatedAt: number;
};

export type AddCartLineInput = {
  menuItemId: string;
  name: string;
  imageUrl: string | null;
  categorySlug: string;
  basePrice: number;
  quantity: number;
  modifiers: ResolvedModifier[];
  notes?: string;
};

export type AddCartLineResult =
  | "added"
  | "merged"
  | "max-lines"
  | "max-quantity";

export type CartState = {
  lines: CartLine[];
  updatedAt: number | null;
  addLine: (input: AddCartLineInput) => AddCartLineResult;
  setQuantity: (lineId: string, quantity: number) => void;
  removeLine: (lineId: string) => void;
  setNotes: (lineId: string, notes: string) => void;
  clearCart: () => void;
};

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

// Revisi tetap berbeda meski dua edit terjadi pada milidetik yang sama.
function nextCartRevision(previous: number | null) {
  return Math.max(Date.now(), previous === null ? 0 : previous + 1);
}

function normalizeNotes(notes: string): string {
  return notes.slice(0, MAX_NOTES_LENGTH);
}

/**
 * Store keranjang per meja. Nama key mengikuti PRD 5.5:
 * `koku:cart:<qrToken>`.
 */
export function cartStorageKey(qrToken: string) {
  return `koku:cart:${qrToken}`;
}

export function createCartStore(qrToken: string) {
  return createStore<CartState>()(
    persist(
      (set, get) => ({
        lines: [],
        updatedAt: null,

        addLine: (input) => {
          const quantity = clampQuantity(input.quantity);
          const lineId = getModifierSignature(
            input.menuItemId,
            input.modifiers,
          );
          const currentLines = get().lines;
          const existing = currentLines.find((line) => line.id === lineId);
          const now = nextCartRevision(get().updatedAt);

          if (existing) {
            const nextQuantity = clampQuantity(existing.quantity + quantity);

            if (nextQuantity === existing.quantity) {
              return "max-quantity";
            }

            set({
              lines: currentLines.map((line) =>
                line.id === lineId
                  ? { ...line, quantity: nextQuantity, updatedAt: now }
                  : line,
              ),
              updatedAt: now,
            });

            return "merged";
          }

          if (currentLines.length >= MAX_CART_LINES) {
            return "max-lines";
          }

          const line: CartLine = {
            id: lineId,
            menuItemId: input.menuItemId,
            name: input.name,
            imageUrl: input.imageUrl,
            categorySlug: input.categorySlug,
            basePrice: input.basePrice,
            unitPrice: computeUnitPrice(input.basePrice, input.modifiers),
            quantity,
            notes: normalizeNotes(input.notes ?? ""),
            modifiers: input.modifiers,
            updatedAt: now,
          };

          set({ lines: [...currentLines, line], updatedAt: now });
          return "added";
        },

        setQuantity: (lineId, quantity) => {
          const now = nextCartRevision(get().updatedAt);

          set((state) => ({
            lines: state.lines.map((line) =>
              line.id === lineId
                ? {
                    ...line,
                    quantity: clampQuantity(quantity),
                    updatedAt: now,
                  }
                : line,
            ),
            updatedAt: now,
          }));
        },

        removeLine: (lineId) => {
          const now = nextCartRevision(get().updatedAt);

          set((state) => ({
            lines: state.lines.filter((line) => line.id !== lineId),
            updatedAt: now,
          }));
        },

        setNotes: (lineId, notes) => {
          const now = nextCartRevision(get().updatedAt);

          set((state) => ({
            lines: state.lines.map((line) =>
              line.id === lineId
                ? { ...line, notes: normalizeNotes(notes), updatedAt: now }
                : line,
            ),
            updatedAt: now,
          }));
        },

        clearCart: () => set({ lines: [], updatedAt: null }),
      }),
      {
        name: cartStorageKey(qrToken),
        storage: createJSONStorage(() => localStorage),
        partialize: ({ lines, updatedAt }) => ({ lines, updatedAt }),
        merge: (saved, current) => {
          const data = saved as Partial<Pick<CartState, "lines" | "updatedAt">> | undefined;
          return {
            ...current,
            lines: Array.isArray(data?.lines) ? data.lines : [],
            updatedAt: typeof data?.updatedAt === "number" ? data.updatedAt : null,
          };
        },
      },
    ),
  );
}

export type CartStore = ReturnType<typeof createCartStore>;

export function selectCartItemCount(state: CartState): number {
  return state.lines.reduce((total, line) => total + line.quantity, 0);
}
