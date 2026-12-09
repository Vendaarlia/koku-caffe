const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(value: number): string {
  return rupiahFormatter.format(value);
}

export const paymentMethodLabel = { QRIS: "QRIS", GOPAY: "GoPay", SHOPEEPAY: "ShopeePay" } as const;

const jakartaFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short",
});

export function formatWib(timestamp: string) {
  return `${jakartaFormatter.format(new Date(timestamp))} WIB`;
}

export function getInitials(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-zÀ-ÿ]/g, ""))
    .filter(Boolean);

  if (words.length === 0) return "KC";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
