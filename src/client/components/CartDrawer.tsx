import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  MAX_CUSTOMER_NAME_LENGTH,
  MAX_LINE_QUANTITY,
  MAX_NOTES_LENGTH,
  PB1_PERCENT,
} from "../../shared/constants";
import { computeLineTotal, computeTotals } from "../../shared/pricing";
import { formatRupiah } from "../lib/format";
import {
  isValidCustomerName,
  readCustomerName,
  writeCustomerName,
} from "../lib/customerName";
import { ApiError, createOrder } from "../lib/api";
import { orderPath } from "../lib/orderQueries";
import { rememberOrder } from "../stores/activeOrdersStore";
import { useCart, useCartApi } from "../stores/cartContext";
import type { CartLine } from "../stores/cartStore";
import { BottomSheet } from "./BottomSheet";

const PAYMENT_METHODS = [
  { value: "QRIS", label: "QRIS", hint: "Scan QR" },
  { value: "GOPAY", label: "GoPay", hint: "E-wallet" },
  { value: "SHOPEEPAY", label: "ShopeePay", hint: "E-wallet" },
] as const;

type PaymentMethodValue = (typeof PAYMENT_METHODS)[number]["value"];

type CartDrawerProps = {
  open: boolean;
  onClose: () => void;
  unavailableItemIds: ReadonlySet<string>;
  qrToken: string;
  checkAvailability: () => Promise<string[]>;
};

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}

export function CartDrawer({
  open,
  onClose,
  unavailableItemIds,
  qrToken,
  checkAvailability,
}: CartDrawerProps) {
  const navigate = useNavigate();
  const cart = useCartApi();
  const lines = useCart((state) => state.lines);
  const setQuantity = useCart((state) => state.setQuantity);
  const removeLine = useCart((state) => state.removeLine);
  const setNotes = useCart((state) => state.setNotes);

  const [customerName, setCustomerName] = useState(readCustomerName);
  const [nameTouched, setNameTouched] = useState(false);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodValue>("QRIS");
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [checkoutUnavailable, setCheckoutUnavailable] = useState<ReadonlySet<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const checkoutLock = useRef(false);

  function isUnavailable(id: string) {
    return unavailableItemIds.has(id) || checkoutUnavailable.has(id);
  }

  function removeCartLine(line: CartLine) {
    removeLine(line.id);
    if (!cart.getState().lines.some(({ menuItemId }) => menuItemId === line.menuItemId)) {
      setCheckoutUnavailable((previous) => {
        const next = new Set(previous);
        next.delete(line.menuItemId);
        return next;
      });
    }
  }

  const totals = useMemo(
    () =>
      computeTotals(
        lines.map((line) => computeLineTotal(line.unitPrice, line.quantity)),
      ),
    [lines],
  );

  const itemCount = useMemo(
    () => lines.reduce((total, line) => total + line.quantity, 0),
    [lines],
  );

  const unavailableLineCount = lines.filter((line) => isUnavailable(line.menuItemId)).length;
  const nameValid = isValidCustomerName(customerName);
  const showNameError = nameTouched && !nameValid;
  const canPay = !submitting && lines.length > 0 && nameValid && unavailableLineCount === 0;

  function handleClose() {
    if (checkoutLock.current) return;
    setCheckoutNotice(null);
    setConfirmRemoveId(null);
    onClose();
  }

  function handleNameChange(value: string) {
    setCustomerName(value);
    writeCustomerName(value);
    setCheckoutNotice(null);
  }

  function handleNameBlur() {
    const trimmed = customerName.trim();
    setCustomerName(trimmed);
    writeCustomerName(trimmed);
  }

  function handleDecrease(line: CartLine) {
    if (line.quantity <= 1) {
      setConfirmRemoveId(line.id);
      return;
    }

    setQuantity(line.id, line.quantity - 1);
  }

  async function handleCheckout() {
    if (!canPay || checkoutLock.current) return;
    checkoutLock.current = true;
    setSubmitting(true);
    setCheckoutNotice(null);
    const checkout = cart.getState();
    try {
      const unavailable = new Set(await checkAvailability());
      const blocked = checkout.lines.filter(({ menuItemId }) => unavailable.has(menuItemId));
      if (blocked.length > 0) {
        setCheckoutUnavailable(new Set(blocked.map(({ menuItemId }) => menuItemId)));
        return;
      }
      const { order } = await createOrder({
        qrToken,
        customerName: customerName.trim(),
        paymentMethod,
        items: checkout.lines.map(({ menuItemId, quantity, modifiers, notes }) => ({
          menuItemId, quantity,
          selectedModifiers: modifiers.map(({ groupId, optionId }) => ({ groupId, optionId })),
          notes: notes || undefined,
        })),
      });
      rememberOrder({ orderId: order.id, qrToken, createdAt: order.createdAt }, checkout.updatedAt);
      navigate(orderPath(order.id, true));
    } catch (error) {
      const ids = error instanceof ApiError && error.status === 409 && error.code === "ITEM_UNAVAILABLE"
        ? error.details?.unavailableItemIds : null;
      const blocked = Array.isArray(ids)
        ? cart.getState().lines.filter(({ menuItemId }) => ids.includes(menuItemId)).map(({ menuItemId }) => menuItemId)
        : [];
      if (blocked.length > 0) {
        setCheckoutUnavailable(new Set(blocked));
        // Segarkan label menu, tetapi baris yang ditolak checkout tetap terkunci sampai dihapus.
        void checkAvailability().catch(() => {});
      } else {
        setCheckoutNotice(error instanceof ApiError ? error.message : "Koneksi bermasalah. Silakan coba lagi.");
      }
    } finally {
      checkoutLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      title={`Keranjang${itemCount > 0 ? ` • ${itemCount} item` : ""}`}
      onClose={handleClose}
      footer={
        <div>
          <dl className="space-y-1 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {formatRupiah(totals.subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">PB1 ({PB1_PERCENT}%)</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {formatRupiah(totals.taxAmount)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-warm-border pt-1.5 text-base font-bold">
              <dt className="text-ink">Total</dt>
              <dd className="text-ink tabular-nums">
                {formatRupiah(totals.grandTotal)}
              </dd>
            </div>
          </dl>

          <p className="mt-1 text-[11px] leading-snug text-muted">
            Harga belum termasuk PB1 {PB1_PERCENT}%, sudah ditambahkan di atas.
          </p>

          {unavailableLineCount > 0 ? (
            <p
              role="alert"
              className="mt-2 rounded-xl border border-crimson/30 bg-[#FDF2F1] px-3 py-2 text-xs font-semibold text-crimson"
            >
              Beberapa menu baru saja habis. Hapus baris bertanda merah untuk
              melanjutkan.
            </p>
          ) : null}

          {checkoutNotice ? (
            <p
              role="alert"
              className="mt-2 rounded-xl border border-amber-warning/30 bg-[#FBF3E3] px-3 py-2 text-xs font-medium text-[#7A5518]"
            >
              {checkoutNotice}
            </p>
          ) : null}

          <button
            type="button"
            disabled={!canPay}
            aria-busy={submitting}
            onClick={() => void handleCheckout()}
            className={`mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none ${
              canPay
                ? "bg-vermilion text-white hover:bg-[#bf2f18]"
                : "cursor-not-allowed bg-warm-border text-muted"
            }`}
          >
            {submitting ? "Membuat pesanan…" : `Bayar • ${formatRupiah(totals.grandTotal)}`}
          </button>
        </div>
      }
    >
      <fieldset disabled={submitting} className="min-w-0">
      {lines.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-washi text-2xl">
            🛒
          </span>
          <p className="mt-4 text-base font-bold text-ink">
            Keranjang masih kosong
          </p>
          <p className="mt-1 max-w-xs text-sm text-muted">
            Pilih menu favorit Anda, lalu atur jumlah dan catatannya di sini.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-ink/20 bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-ink/40 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
          >
            Kembali ke Menu
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {lines.map((line) => {
            const unavailable = isUnavailable(line.menuItemId);
            const isEditingNotes = editingNotesId === line.id;
            const modifierSummary = line.modifiers
              .map((modifier) => modifier.optionLabel)
              .join(" · ");

            return (
              <li
                key={line.id}
                className={`rounded-2xl border p-3 ${
                  unavailable
                    ? "border-crimson/40 bg-[#FDF2F1]"
                    : "border-warm-border bg-surface"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm leading-tight font-semibold text-ink">
                      {line.name}
                    </p>
                    {modifierSummary ? (
                      <p className="mt-1 text-xs leading-snug text-muted">
                        {modifierSummary}
                      </p>
                    ) : null}
                    {line.notes && !isEditingNotes ? (
                      <p className="mt-1 text-xs leading-snug text-muted italic">
                        Catatan: {line.notes}
                      </p>
                    ) : null}
                  </div>
                  <p className="shrink-0 text-sm font-bold text-ink tabular-nums">
                    {formatRupiah(
                      computeLineTotal(line.unitPrice, line.quantity),
                    )}
                  </p>
                </div>

                {unavailable ? (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-crimson/20 bg-surface px-3 py-2">
                    <div>
                      <span className="inline-flex rounded-full bg-crimson px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                        Habis
                      </span>
                      <p className="mt-1 text-xs text-crimson">
                        Menu ini baru saja habis.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        removeCartLine(line);
                        if (editingNotesId === line.id) {
                          setEditingNotesId(null);
                        }
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-crimson px-3 text-xs font-semibold text-white transition-colors hover:bg-[#971d14] focus-visible:ring-2 focus-visible:ring-crimson focus-visible:outline-none"
                    >
                      <TrashIcon />
                      Hapus
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-full border border-warm-border">
                      <button
                        type="button"
                        aria-label={`Kurangi jumlah ${line.name}`}
                        onClick={() => handleDecrease(line)}
                        className="inline-flex size-11 items-center justify-center rounded-full text-lg font-bold text-ink transition-colors hover:bg-washi focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
                      >
                        −
                      </button>
                      <span
                        aria-live="polite"
                        className="w-7 text-center text-sm font-bold text-ink tabular-nums"
                      >
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah jumlah ${line.name}`}
                        disabled={line.quantity >= MAX_LINE_QUANTITY}
                        onClick={() =>
                          setQuantity(line.id, line.quantity + 1)
                        }
                        className="inline-flex size-11 items-center justify-center rounded-full text-lg font-bold text-ink transition-colors hover:bg-washi disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setEditingNotesId(isEditingNotes ? null : line.id)
                      }
                      className="inline-flex min-h-11 items-center rounded-full px-2 text-xs font-semibold text-vermilion transition-colors hover:bg-[#FBE9E4] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
                    >
                      {line.notes ? "Ubah catatan" : "+ Catatan"}
                    </button>
                  </div>
                )}

                {confirmRemoveId === line.id ? (
                  <div className="mt-2 rounded-xl border border-crimson/25 bg-surface p-2.5">
                    <p className="text-xs font-semibold text-ink">
                      Hapus {line.name} dari keranjang?
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          removeCartLine(line);
                          setConfirmRemoveId(null);
                          if (editingNotesId === line.id) {
                            setEditingNotesId(null);
                          }
                        }}
                        className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-crimson px-3 text-xs font-semibold text-white transition-colors hover:bg-[#971d14] focus-visible:ring-2 focus-visible:ring-crimson focus-visible:outline-none"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-warm-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-washi focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : null}

                {isEditingNotes && !unavailable ? (
                  <div className="mt-2">
                    <label
                      htmlFor={`notes-${line.id}`}
                      className="text-xs font-semibold text-ink"
                    >
                      Catatan untuk {line.name}
                    </label>
                    <textarea
                      id={`notes-${line.id}`}
                      value={line.notes}
                      maxLength={MAX_NOTES_LENGTH}
                      rows={2}
                      onChange={(event) =>
                        setNotes(line.id, event.target.value)
                      }
                      placeholder="Contoh: tanpa daun bawang"
                      className="mt-1 w-full resize-none rounded-xl border border-warm-border bg-washi px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-vermilion focus:ring-2 focus:ring-vermilion/20 focus:outline-none"
                    />
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span>
                        {line.notes.length}/{MAX_NOTES_LENGTH}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingNotesId(null)}
                        className="inline-flex min-h-11 items-center px-1 font-semibold text-vermilion focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
                      >
                        Selesai
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {lines.length > 0 ? (
        <>
          <div className="mt-5 rounded-2xl border border-warm-border bg-surface p-3">
            <label
              htmlFor="customer-name"
              className="text-sm font-semibold text-ink"
            >
              Nama Panggilan
            </label>
            <input
              id="customer-name"
              type="text"
              value={customerName}
              maxLength={MAX_CUSTOMER_NAME_LENGTH}
              autoComplete="given-name"
              onChange={(event) => handleNameChange(event.target.value)}
              onBlur={() => {
                handleNameBlur();
                setNameTouched(true);
              }}
              placeholder="Contoh: Raka"
              aria-invalid={showNameError}
              aria-describedby="customer-name-help"
              className={`mt-1.5 w-full rounded-xl border bg-washi px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:ring-2 focus:outline-none ${
                showNameError
                  ? "border-crimson/50 focus:border-crimson focus:ring-crimson/20"
                  : "border-warm-border focus:border-vermilion focus:ring-vermilion/20"
              }`}
            />
            <p
              id="customer-name-help"
              className={`mt-1 text-[11px] ${
                showNameError ? "text-crimson" : "text-muted"
              }`}
            >
              Wajib, 1–{MAX_CUSTOMER_NAME_LENGTH} karakter. Disimpan untuk
              pesanan berikutnya.
            </p>
          </div>

          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-ink">
              Metode Bayar
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((method) => {
                const selected = paymentMethod === method.value;

                return (
                  <label
                    key={method.value}
                    className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink has-[:focus-visible]:outline-none ${
                      selected
                        ? "border-vermilion bg-[#FBE9E4]"
                        : "border-warm-border bg-surface hover:bg-washi"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-method"
                      value={method.value}
                      checked={selected}
                      onChange={() => setPaymentMethod(method.value)}
                      className="sr-only"
                    />
                    <span className="block text-xs font-bold text-ink">
                      {method.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-muted">
                      {method.hint}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </>
      ) : null}
      </fieldset>
    </BottomSheet>
  );
}
