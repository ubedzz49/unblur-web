// Shared nav model for the admin left sidebar -- one source of truth for section keys,
// labels, and which ones are locked/planned placeholders, used by both AdminSidebar and
// the admin page's section switch so the two can't drift out of sync.

export type Section =
  | "overview"
  | "users"
  | "complaints"
  | "revenue"
  | "payouts"
  | "taxonomy"
  | "doubts"
  | "seminars-gds"
  | "communications"
  | "reports"
  | "logging"
  | "access-control"
  | "audit-log";

export interface NavItem {
  key: Section;
  label: string;
  locked?: boolean;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { key: "overview", label: "Overview" },
      { key: "users", label: "Users" },
    ],
  },
  {
    label: "Trust and safety",
    items: [{ key: "complaints", label: "Complaints" }],
  },
  {
    label: "Finance",
    items: [
      { key: "revenue", label: "Revenue dashboard" },
      { key: "payouts", label: "Payout ledger" },
    ],
  },
  {
    label: "Content",
    items: [
      { key: "taxonomy", label: "Taxonomy" },
      { key: "doubts", label: "Doubts" },
    ],
  },
  {
    label: "Sessions",
    items: [{ key: "seminars-gds", label: "Seminars and GDs" }],
  },
  {
    label: "Other",
    items: [
      { key: "communications", label: "Communications" },
      { key: "reports", label: "Reports" },
      { key: "logging", label: "Logging" },
      { key: "access-control", label: "Access control" },
      { key: "audit-log", label: "Audit log" },
    ],
  },
];

export const SECTION_LABEL: Record<Section, string> = NAV_GROUPS.flatMap((g) => g.items).reduce(
  (acc, item) => ({ ...acc, [item.key]: item.label }),
  {} as Record<Section, string>,
);
