"use client";

import { useCredits } from "@/lib/queries/credits";
import { Card } from "@/components/scoreboard/kit";
import { intlLocale } from "@/lib/i18n/intl-locale";

const REASONS: Record<string, string> = {
  welcome: "Welcome credits",
  payment: "Paid for a session",
  refund: "Refund",
  payout: "Earned by helping",
};

// Teach-to-learn credits: earned by helping for credits, spent on help for your own doubts.
export function CreditsCard() {
  const credits = useCredits();
  if (credits.isLoading) return <Card className="mb-9 p-5 text-sm text-muted-foreground">Loading your credits…</Card>;
  if (credits.isError || !credits.data) return <Card className="mb-9 p-5 text-sm text-muted-foreground">Couldn&apos;t load your credits just now.</Card>;
  const { balance, history } = credits.data;
  return (
    <Card className="mb-9 p-5">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <span className="text-sm font-semibold">Your balance</span>
        <span className="num text-2xl font-bold" data-testid="credit-balance">
          {balance} <span className="text-sm font-medium text-muted-foreground">{balance === 1 ? "credit" : "credits"}</span>
        </span>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        1 credit is 1 minute of help. Help someone for credits, then spend them when you need help yourself.
      </p>
      <ul className="divide-y divide-border text-[13px]">
        {history.slice(0, 5).map((entry) => (
          <li key={entry.id} className="flex justify-between py-2">
            <span>
              {REASONS[entry.reason] ?? entry.reason}
              <span className="ms-2 text-xs text-muted-foreground">
                {new Date(entry.createdAt).toLocaleDateString(intlLocale(), { day: "numeric", month: "short" })}
              </span>
            </span>
            <span className="num font-semibold" style={{ color: entry.delta > 0 ? "var(--green)" : undefined }}>
              {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
