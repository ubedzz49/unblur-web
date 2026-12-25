import { request } from "@/lib/api";

export interface CreditEntry {
  id: string;
  delta: number;
  reason: "welcome" | "payment" | "refund" | "payout";
  referenceType: string;
  referenceId: string;
  createdAt: string;
}

export function getCredits(token: string) {
  return request<{ balance: number; history: CreditEntry[] }>("/credits", { headers: { Authorization: `Bearer ${token}` } });
}
