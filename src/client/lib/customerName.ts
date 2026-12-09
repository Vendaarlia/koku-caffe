import { MAX_CUSTOMER_NAME_LENGTH } from "../../shared/constants";

const CUSTOMER_NAME_KEY = "koku:customerName";

/** Nama panggilan terakhir dari localStorage (PRD 5.5). */
export function readCustomerName(): string {
  try {
    return (localStorage.getItem(CUSTOMER_NAME_KEY) ?? "").slice(
      0,
      MAX_CUSTOMER_NAME_LENGTH,
    );
  } catch {
    return "";
  }
}

export function writeCustomerName(name: string): void {
  try {
    const trimmed = name.trim().slice(0, MAX_CUSTOMER_NAME_LENGTH);

    if (trimmed) {
      localStorage.setItem(CUSTOMER_NAME_KEY, trimmed);
    } else {
      localStorage.removeItem(CUSTOMER_NAME_KEY);
    }
  } catch {
    // localStorage dapat diblokir (mis. mode privat); keranjang tetap jalan.
  }
}

export function isValidCustomerName(name: string): boolean {
  const trimmed = name.trim();

  return (
    trimmed.length >= 1 &&
    trimmed.length <= MAX_CUSTOMER_NAME_LENGTH &&
    !hasControlCharacter(trimmed)
  );
}

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;

    if (codePoint <= 0x1f || codePoint === 0x7f) return true;
  }

  return false;
}
