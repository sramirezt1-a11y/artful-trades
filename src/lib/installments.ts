/**
 * Demostrative installment split for the checkout.
 *
 * It only divides the amount that must be paid (products + shipping) into equal parts, with no
 * interest of any kind. It is NOT a quote from Mercado Pago: once the gateway is connected this
 * split must be replaced by the real installments the card's issuer returns.
 *
 * Amounts are handled in integer cents so that the sum of all installments always matches the
 * total exactly: the last installment absorbs any rounding difference.
 */
import { formatPEN } from "@/lib/catalog";

/** Installment options offered while Mercado Pago is not connected. */
export const DEMO_INSTALLMENTS = [1, 2, 3, 6, 12] as const;

export type InstallmentPlan = {
  /** Number of installments. */
  count: number;
  /** Amount of each of the first installments, in soles. */
  amount: number;
  /** Amount of the last installment, in soles (absorbs the rounding difference). */
  lastAmount: number;
  /** Financed total, in soles. */
  total: number;
  /** True when the last installment differs from the others because of rounding. */
  adjusted: boolean;
};

const toCents = (soles: number) => Math.round((Number.isFinite(soles) ? soles : 0) * 100);

export function installmentPlan(totalSoles: number, count: number): InstallmentPlan {
  const n = Number.isInteger(count) && count >= 1 ? count : 1;
  const cents = Math.max(0, toCents(totalSoles));
  let base = Math.round(cents / n);
  let last = cents - base * (n - 1);
  if (last < 0) {
    // Very small totals where rounding up would leave a negative last installment.
    base = Math.floor(cents / n);
    last = cents - base * (n - 1);
  }
  return {
    count: n,
    amount: base / 100,
    lastAmount: last / 100,
    total: cents / 100,
    adjusted: last !== base,
  };
}

/** "3 cuotas de S/ 22.67" / "1 cuota de S/ 68.00". */
export const installmentLabel = (plan: InstallmentPlan) =>
  `${plan.count} ${plan.count === 1 ? "cuota" : "cuotas"} de ${formatPEN(plan.amount)}`;

/** Sum of every installment, in soles. */
export const installmentSum = (plan: InstallmentPlan) =>
  (Math.round(plan.amount * 100) * (plan.count - 1) + Math.round(plan.lastAmount * 100)) / 100;
