// How a seminar's or GD's status reads on screen ("in_progress" -> "Live now", etc.).
const EVENT_STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  open: "Open",
  live: "Live now",
  in_progress: "Live now",
  completed: "Finished",
  cancelled: "Cancelled",
};

// Any API status as a readable label: "in_review" -> "In review".
export function humanStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
}

export function eventStatusLabel(status: string): string {
  return EVENT_STATUS_LABEL[status] ?? humanStatus(status);
}

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Awaiting payment",
  completed: "Paid",
  refunded: "Refunded",
  failed: "Failed",
};

export function paymentStatusLabel(status: string): string {
  return PAYMENT_STATUS_LABEL[status] ?? humanStatus(status);
}
