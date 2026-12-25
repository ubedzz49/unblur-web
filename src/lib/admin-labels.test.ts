import { describe, expect, it } from "vitest";
import { auditActionLabel, expertiseKindLabel, humanizeCode, paymentTypeLabel, targetTypeLabel } from "./admin-labels";

describe("admin labels", () => {
  it("maps known codes to plain labels", () => {
    expect(auditActionLabel("resolve_complaint")).toBe("Resolved a complaint");
    expect(targetTypeLabel("ai_notes_delivery")).toBe("AI notes");
    expect(paymentTypeLabel("gd_organizer")).toBe("GD organiser fee");
    expect(expertiseKindLabel("academic")).toBe("Academic");
    expect(expertiseKindLabel("user-submitted")).toBe("Suggested by users");
  });

  it("ignores case in codes", () => {
    expect(expertiseKindLabel("Competitive")).toBe("Competitive exams");
  });

  it("still reads well for a code it doesn't know", () => {
    expect(auditActionLabel("retry_payout")).toBe("Retry payout");
    expect(humanizeCode("")).toBe("");
  });
});
