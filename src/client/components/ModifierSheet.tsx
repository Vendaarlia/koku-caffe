import { useMemo, useState } from "react";
import { MAX_LINE_QUANTITY } from "../../shared/constants";
import {
  computeUnitPrice,
  resolveModifiers,
  type ModifierSelection,
  type ResolvedModifier,
} from "../../shared/pricing";
import type { MenuItem } from "../lib/api";
import { formatRupiah } from "../lib/format";
import { BottomSheet } from "./BottomSheet";
import { MenuImage } from "./MenuImage";

type ModifierSheetProps = {
  item: MenuItem;
  categorySlug: string;
  onClose: () => void;
  onAdd: (modifiers: ResolvedModifier[], quantity: number) => void;
};

export function ModifierSheet({
  item,
  categorySlug,
  onClose,
  onAdd,
}: ModifierSheetProps) {
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const selectedModifiers = useMemo(
    () =>
      item.modifiers.flatMap((group) => {
        const optionId = selections[group.id];
        if (!optionId) return [];

        const option = group.options.find(
          (candidate) => candidate.id === optionId,
        );
        if (!option) return [];

        return [
          {
            groupId: group.id,
            groupName: group.name,
            optionId: option.id,
            optionLabel: option.label,
            extraPrice: option.extraPrice,
          },
        ];
      }),
    [item.modifiers, selections],
  );

  const requiredComplete = item.modifiers.every(
    (group) => !group.required || Boolean(selections[group.id]),
  );
  const canAdd = requiredComplete && item.isAvailable;
  const unitPrice = computeUnitPrice(item.price, selectedModifiers);

  function selectOption(groupId: string, optionId: string) {
    setSelections((current) => ({ ...current, [groupId]: optionId }));
    setError(null);
  }

  function clearOptionalGroup(groupId: string) {
    setSelections((current) => {
      const next = { ...current };
      delete next[groupId];
      return next;
    });
    setError(null);
  }

  function handleAdd() {
    if (!item.isAvailable) return;

    const modifierSelections: ModifierSelection[] = Object.entries(
      selections,
    ).map(([groupId, optionId]) => ({ groupId, optionId }));

    try {
      const resolved = resolveModifiers(item.modifiers, modifierSelections);
      onAdd(resolved, quantity);
    } catch {
      setError("Lengkapi semua pilihan wajib terlebih dahulu.");
    }
  }

  return (
    <BottomSheet
      open
      title="Pilih Modifier"
      onClose={onClose}
      footer={
        <div className="space-y-2">
          {!item.isAvailable ? (
            <p role="alert" className="text-xs font-medium text-crimson">
              Menu ini baru saja habis. Silakan pilih menu lain.
            </p>
          ) : error ? (
            <p role="alert" className="text-xs font-medium text-crimson">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            disabled={!canAdd}
            onClick={handleAdd}
            className={`inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none ${
              canAdd
                ? "bg-vermilion text-white hover:bg-[#bf2f18]"
                : "cursor-not-allowed bg-warm-border text-muted"
            }`}
          >
            Tambah • {formatRupiah(unitPrice * quantity)}
          </button>
        </div>
      }
    >
      <div className="flex items-center gap-3 rounded-2xl bg-washi p-3">
        <MenuImage
          name={item.name}
          imageUrl={item.imageUrl}
          categorySlug={categorySlug}
          isAvailable={item.isAvailable}
        />
        <div className="min-w-0">
          <p className="text-base leading-tight font-bold text-ink">
            {item.name}
          </p>
          <p className="mt-1 text-sm text-muted">
            Harga dasar {formatRupiah(item.price)}
          </p>
          {item.description ? (
            <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted">
              {item.description}
            </p>
          ) : null}
        </div>
      </div>

      {item.modifiers.map((group) => (
        <fieldset key={group.id} className="mt-5">
          <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span>{group.name}</span>
            {group.required ? (
              <span className="rounded-full bg-[#FBE9E4] px-2 py-0.5 text-[10px] font-bold tracking-wide text-crimson">
                Wajib
              </span>
            ) : (
              <span className="text-[10px] font-medium text-muted">
                Opsional
              </span>
            )}
          </legend>

          <div className="mt-2 space-y-2">
            {!group.required ? (
              <label
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                  selections[group.id]
                    ? "border-warm-border bg-surface"
                    : "border-vermilion bg-[#FBE9E4]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`modifier-${group.id}`}
                    checked={!selections[group.id]}
                    onChange={() => clearOptionalGroup(group.id)}
                    className="size-4 accent-vermilion"
                  />
                  <span className="font-medium text-ink">Tanpa tambahan</span>
                </span>
              </label>
            ) : null}

            {group.options.map((option) => {
              const checked = selections[group.id] === option.id;

              return (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                    checked
                      ? "border-vermilion bg-[#FBE9E4]"
                      : "border-warm-border bg-surface"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`modifier-${group.id}`}
                      value={option.id}
                      checked={checked}
                      onChange={() => selectOption(group.id, option.id)}
                      className="size-4 accent-vermilion"
                    />
                    <span className="font-medium text-ink">{option.label}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-muted tabular-nums">
                    {option.extraPrice > 0
                      ? `+${formatRupiah(option.extraPrice)}`
                      : "Termasuk"}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-warm-border bg-surface px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-ink">Jumlah</p>
          <p className="text-xs text-muted">
            Maks. {MAX_LINE_QUANTITY} per baris
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Kurangi jumlah"
            disabled={quantity <= 1}
            onClick={() => setQuantity((current) => Math.max(1, current - 1))}
            className="inline-flex size-10 items-center justify-center rounded-full border border-warm-border text-lg font-bold text-ink transition-colors hover:bg-washi disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
          >
            −
          </button>
          <span
            aria-live="polite"
            className="w-8 text-center text-lg font-bold text-ink tabular-nums"
          >
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Tambah jumlah"
            disabled={quantity >= MAX_LINE_QUANTITY}
            onClick={() =>
              setQuantity((current) =>
                Math.min(MAX_LINE_QUANTITY, current + 1),
              )
            }
            className="inline-flex size-10 items-center justify-center rounded-full border border-warm-border text-lg font-bold text-ink transition-colors hover:bg-washi disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
          >
            +
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
