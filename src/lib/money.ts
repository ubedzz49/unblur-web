import type { PaymentMethod } from "@/lib/api";

// rupees from paise, without decimals when there are none (₹49, ₹49.50)
export function formatRupees(amountCents: number): string {
  const rupees = amountCents / 100;
  return Number.isInteger(rupees) ? `₹${rupees}` : `₹${rupees.toFixed(2)}`;
}

// a price in its own unit: rupees, or teach-to-learn credits (1 credit = 1 minute of help)
export function formatPrice(amount: number, method: PaymentMethod | "INR" | "CREDITS" | string | undefined): string {
  if (method === "credits" || method === "CREDITS") return `${amount} ${amount === 1 ? "credit" : "credits"}`;
  return formatRupees(amount);
}
