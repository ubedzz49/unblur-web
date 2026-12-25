// The admin console gets machine codes from the services (audit actions like "resolve_complaint",
// payment types like "gd_organizer", taxonomy kinds like "academic"). Shown raw they stay English
// in every language and read like a database dump, so each code maps to a plain label here; the
// DOM translator then translates the label like any other UI text.
//
// A code without an entry still gets a readable label ("retry_payout" -> "Retry payout"), so a new
// code from a service never breaks the page; it only waits for a label (and translation) here.

const AUDIT_ACTIONS: Record<string, string> = {
  resolve_complaint: "Resolved a complaint",
  refund: "Refunded a payment",
  refund_booking: "Refunded a booking",
  retry_ai_notes_delivery: "Retried AI notes",
  cancel_seminar: "Cancelled a seminar",
  cancel_gd: "Cancelled a group discussion",
  create_admin_user: "Created an admin account",
  revoke_admin_user: "Revoked an admin account",
  block_user: "Blocked a user",
  unblock_user: "Unblocked a user",
  send_admin_notification: "Sent a message to users",
  set_log_level: "Changed a log level",
  update_gateway_routes: "Changed gateway routes",
};

const TARGET_TYPES: Record<string, string> = {
  complaint: "Complaint",
  payment: "Payment",
  booking: "Booking",
  ai_notes_delivery: "AI notes",
  seminar: "Seminar",
  gd: "Group discussion",
  user: "User",
  admin_user: "Admin account",
  gateway: "Gateway",
  service: "Service",
};

const PAYMENT_TYPES: Record<string, string> = {
  resolution: "1:1 session",
  seminar_entry: "Seminar entry",
  gd_organizer: "GD organiser fee",
  gd_entry: "GD entry",
  answer_clip: "Answer clip",
};

const EXPERTISE_KINDS: Record<string, string> = {
  academic: "Academic",
  competitive: "Competitive exams",
  corporate: "Corporate",
  life: "Life skills",
  "user-submitted": "Suggested by users",
};

export function humanizeCode(code: string): string {
  const words = code.replace(/[_-]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : code;
}

const lookup = (table: Record<string, string>) => (code: string) => table[code.toLowerCase()] ?? humanizeCode(code);

export const auditActionLabel = lookup(AUDIT_ACTIONS);
export const targetTypeLabel = lookup(TARGET_TYPES);
export const paymentTypeLabel = lookup(PAYMENT_TYPES);
export const expertiseKindLabel = lookup(EXPERTISE_KINDS);
