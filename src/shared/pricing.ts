/**
 * Perhitungan harga bersama klien & server (PRD 4.1).
 *
 * Server tetap menjadi sumber kebenaran: fungsi-fungsi ini hanya dipakai
 * untuk tampilan di klien dan untuk validasi awal di server pada milestone
 * berikutnya. Semua nilai adalah integer Rupiah.
 */
import { PB1_PERCENT } from "./constants";

export const MODIFIER_INVALID = "MODIFIER_INVALID" as const;

export type PricingModifierOption = {
  id: string;
  label: string;
  extraPrice: number;
};

export type PricingModifierGroup = {
  id: string;
  name: string;
  required: boolean;
  options: PricingModifierOption[];
};

export type ModifierSelection = {
  groupId: string;
  optionId: string;
};

export type ResolvedModifier = {
  groupId: string;
  groupName: string;
  optionId: string;
  optionLabel: string;
  extraPrice: number;
};

export type PriceTotals = {
  subtotal: number;
  taxAmount: number;
  grandTotal: number;
};

/** Pelanggaran aturan modifier (PRD 4.2). */
export class ModifierInvalidError extends Error {
  readonly code = MODIFIER_INVALID;
  readonly reason: string;

  constructor(reason: string) {
    super(`Modifier tidak valid: ${reason}`);
    this.name = "ModifierInvalidError";
    this.reason = reason;
  }
}

/**
 * Validasi pilihan modifier lalu ubah menjadi snapshot lengkap.
 * Melempar `ModifierInvalidError` bila grup duplikat, grup/opsi tidak dikenal,
 * atau grup wajib belum dipilih.
 */
export function resolveModifiers(
  groups: readonly PricingModifierGroup[],
  selections: readonly ModifierSelection[],
): ResolvedModifier[] {
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const selectionByGroup = new Map<string, ModifierSelection>();

  for (const selection of selections) {
    if (!groupById.has(selection.groupId)) {
      throw new ModifierInvalidError(
        `Grup modifier ${selection.groupId} tidak ada pada item.`,
      );
    }

    if (selectionByGroup.has(selection.groupId)) {
      throw new ModifierInvalidError(
        `Grup modifier ${selection.groupId} dikirim lebih dari sekali.`,
      );
    }

    selectionByGroup.set(selection.groupId, selection);
  }

  const resolved: ResolvedModifier[] = [];

  for (const group of groups) {
    const selection = selectionByGroup.get(group.id);

    if (!selection) {
      if (group.required) {
        throw new ModifierInvalidError(
          `Grup wajib ${group.name} belum dipilih.`,
        );
      }
      continue;
    }

    const option = group.options.find(
      (candidate) => candidate.id === selection.optionId,
    );

    if (!option) {
      throw new ModifierInvalidError(
        `Opsi ${selection.optionId} tidak ada di grup ${group.name}.`,
      );
    }

    resolved.push({
      groupId: group.id,
      groupName: group.name,
      optionId: option.id,
      optionLabel: option.label,
      extraPrice: option.extraPrice,
    });
  }

  return resolved;
}

/** Harga final per unit, termasuk seluruh tambahan modifier. */
export function computeUnitPrice(
  basePrice: number,
  modifiers: readonly Pick<ResolvedModifier, "extraPrice">[],
): number {
  return modifiers.reduce(
    (unitPrice, modifier) => unitPrice + modifier.extraPrice,
    basePrice,
  );
}

export function computeLineTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}

/** Subtotal, PB1 10%, dan total dari daftar harga baris. */
export function computeTotals(lineTotals: readonly number[]): PriceTotals {
  const subtotal = lineTotals.reduce((total, lineTotal) => total + lineTotal, 0);
  const taxAmount = Math.round((subtotal * PB1_PERCENT) / 100);

  return {
    subtotal,
    taxAmount,
    grandTotal: subtotal + taxAmount,
  };
}

/**
 * Identitas baris keranjang: menuItemId + set opsi modifier.
 * Urutan pilihan tidak memengaruhi identitas (PRD 5.4C).
 */
export function getModifierSignature(
  menuItemId: string,
  modifiers: readonly Pick<ResolvedModifier, "groupId" | "optionId">[],
): string {
  const optionSignature = modifiers
    .map((modifier) => `${modifier.groupId}:${modifier.optionId}`)
    .sort()
    .join("|");

  return `${menuItemId}::${optionSignature}`;
}
