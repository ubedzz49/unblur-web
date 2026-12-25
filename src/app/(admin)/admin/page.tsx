"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { useAuth } from "@/lib/auth-context";
import { Section } from "@/components/admin/nav";
import { AccessControlSection, AuditLogSection } from "./sections/access";
import { CommunicationsSection } from "./sections/communications";
import { ComplaintsSection } from "./sections/complaints";
import { DoubtsSection, ReportsSection } from "./sections/content";
import { SeminarsGdsSection } from "./sections/events";
import { LoggingSection } from "./sections/logging";
import { PayoutsSection } from "./sections/money";
import { RevenueSection } from "./sections/revenue";
import { OverviewSection } from "./sections/overview";
import { TaxonomySection } from "./sections/taxonomy";
import { UsersSection } from "./sections/users";

// The admin console: a sidebar of sections, each in its own module under ./sections.
function SectionContent({ section, setSection }: { section: Section; setSection: (s: Section) => void }) {
  switch (section) {
    case "overview":
      return <OverviewSection onNavigate={setSection} />;
    case "users":
      return <UsersSection />;
    case "complaints":
      return <ComplaintsSection />;
    case "taxonomy":
      return <TaxonomySection />;
    case "seminars-gds":
      return <SeminarsGdsSection />;
    case "communications":
      return <CommunicationsSection />;
    case "access-control":
      return <AccessControlSection onNavigate={setSection} />;
    case "audit-log":
      return <AuditLogSection />;
    case "revenue":
      return <RevenueSection />;
    case "payouts":
      return <PayoutsSection />;
    case "doubts":
      return <DoubtsSection />;
    case "reports":
      return <ReportsSection />;
    case "logging":
      return <LoggingSection />;
    default:
      return null;
  }
}

export default function AdminDashboardPage() {
  const [section, setSection] = useState<Section>("overview");
  const router = useRouter();
  const { logout } = useAuth();

  return (
    <div style={{ display: "grid", gridTemplateColumns: "230px 1fr", minHeight: "100vh" }}>
      <AdminSidebar
        active={section}
        onSelect={setSection}
        onLogout={() => {
          logout();
          router.push("/login");
        }}
      />
      <div style={{ padding: "30px 36px 80px" }}>
        <SectionContent section={section} setSection={setSection} />
      </div>
    </div>
  );
}
