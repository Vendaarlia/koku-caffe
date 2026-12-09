import { describe, expect, it } from "vitest";
import {
  ModifierInvalidError,
  computeLineTotal,
  computeTotals,
  computeUnitPrice,
  getModifierSignature,
  resolveModifiers,
  type PricingModifierGroup,
} from "./pricing";

const modifierGroups: PricingModifierGroup[] = [
  {
    id: "spice-level",
    name: "Level Pedas",
    required: true,
    options: [
      { id: "not-spicy", label: "Tidak Pedas", extraPrice: 0 },
      { id: "togarashi", label: "Togarashi Spicy", extraPrice: 2_000 },
    ],
  },
  {
    id: "topping",
    name: "Topping",
    required: false,
    options: [{ id: "onsen-egg", label: "Onsen Egg", extraPrice: 5_000 }],
  },
];

function expectModifierInvalid(action: () => unknown): void {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(ModifierInvalidError);
    expect((error as ModifierInvalidError).code).toBe("MODIFIER_INVALID");
    return;
  }

  throw new Error("Seharusnya melempar ModifierInvalidError");
}

describe("pricing (PRD 13.1)", () => {
  it("menghitung Katsu Don + Togarashi qty 1", () => {
    const modifiers = resolveModifiers(modifierGroups, [
      { groupId: "spice-level", optionId: "togarashi" },
    ]);
    const unitPrice = computeUnitPrice(38_000, modifiers);
    const lineTotal = computeLineTotal(unitPrice, 1);

    expect(unitPrice).toBe(40_000);
    expect(lineTotal).toBe(40_000);
    expect(computeTotals([lineTotal])).toEqual({
      subtotal: 40_000,
      taxAmount: 4_000,
      grandTotal: 44_000,
    });
  });

  it("menghitung Edamame 15.000 x 3", () => {
    const unitPrice = computeUnitPrice(15_000, []);
    const lineTotal = computeLineTotal(unitPrice, 3);

    expect(lineTotal).toBe(45_000);
    expect(computeTotals([lineTotal])).toEqual({
      subtotal: 45_000,
      taxAmount: 4_500,
      grandTotal: 49_500,
    });
  });

  it("membulatkan PB1 dari subtotal 12.345 menjadi 1.235", () => {
    expect(computeTotals([12_345])).toEqual({
      subtotal: 12_345,
      taxAmount: 1_235,
      grandTotal: 13_580,
    });
  });

  it("menghitung dua baris item sama dengan modifier berbeda secara terpisah", () => {
    const firstModifiers = resolveModifiers(modifierGroups, [
      { groupId: "spice-level", optionId: "togarashi" },
    ]);
    const secondModifiers = resolveModifiers(modifierGroups, [
      { groupId: "spice-level", optionId: "not-spicy" },
    ]);

    const firstSignature = getModifierSignature("menu-katsu-don", firstModifiers);
    const secondSignature = getModifierSignature(
      "menu-katsu-don",
      secondModifiers,
    );

    expect(firstSignature).not.toBe(secondSignature);
    expect(firstSignature).toBe(
      getModifierSignature(
        "menu-katsu-don",
        resolveModifiers(modifierGroups, [
          { groupId: "spice-level", optionId: "togarashi" },
        ]),
      ),
    );

    const firstLineTotal = computeLineTotal(
      computeUnitPrice(38_000, firstModifiers),
      1,
    );
    const secondLineTotal = computeLineTotal(
      computeUnitPrice(38_000, secondModifiers),
      1,
    );

    expect(computeTotals([firstLineTotal, secondLineTotal])).toEqual({
      subtotal: 78_000,
      taxAmount: 7_800,
      grandTotal: 85_800,
    });
  });

  it("menolak modifier wajib yang kosong", () => {
    expectModifierInvalid(() => resolveModifiers(modifierGroups, []));
  });

  it("menolak optionId yang tidak ada di grup", () => {
    expectModifierInvalid(() =>
      resolveModifiers(modifierGroups, [
        { groupId: "spice-level", optionId: "onsen-egg" },
      ]),
    );
  });

  it("menolak grup duplikat dalam satu item", () => {
    expectModifierInvalid(() =>
      resolveModifiers(modifierGroups, [
        { groupId: "spice-level", optionId: "togarashi" },
        { groupId: "spice-level", optionId: "not-spicy" },
      ]),
    );
  });

  it("mengizinkan grup opsional tidak dipilih", () => {
    const modifiers = resolveModifiers(modifierGroups, [
      { groupId: "spice-level", optionId: "not-spicy" },
    ]);

    expect(modifiers).toHaveLength(1);
    expect(modifiers[0]?.groupName).toBe("Level Pedas");
  });
});
