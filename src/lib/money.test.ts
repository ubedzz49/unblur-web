import { describe, expect, it } from "vitest";
import { formatPrice, formatRupees } from "./money";

describe("money", () => {
  it("shows rupees without needless decimals", () => {
    expect(formatRupees(1000)).toBe("₹10");
    expect(formatRupees(4950)).toBe("₹49.50");
  });

  it("shows credits as credits, not rupees", () => {
    expect(formatPrice(20, "credits")).toBe("20 credits");
    expect(formatPrice(1, "CREDITS")).toBe("1 credit");
    expect(formatPrice(5000, "money")).toBe("₹50");
    expect(formatPrice(5000, undefined)).toBe("₹50");
  });
});
