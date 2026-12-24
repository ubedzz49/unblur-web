"use client";

import Link from "next/link";
import { PageTransition } from "@/components/ui/PageTransition";
import { useMyAiNotes } from "@/lib/queries/ai-notes";
import type { AiNotesDeliveryStatus } from "@/lib/api";
import { Card, EmptyState, ListRow, Pill } from "@/components/scoreboard/kit";
import { intlLocale } from "@/lib/i18n/intl-locale";

const STATUS_LABEL: Record<AiNotesDeliveryStatus, string> = {
  pending: "Generating",
  generated: "Finishing up",
  sent: "Delivered",
  failed: "Failed",
};

const STATUS_TONE: Record<AiNotesDeliveryStatus, "outline" | "success" | "danger"> = {
  pending: "outline",
  generated: "outline",
  sent: "success",
  failed: "danger",
};

/** No mockup covers this list -- designed fresh in the same system: card rows with
 * the .detail-card / .section-label pattern from booking-detail.html, linking into
 * the existing per-delivery detail page. */
export default function AiNotesListPage() {
  const notes = useMyAiNotes();

  return (
    <PageTransition>
      <div className="mx-auto max-w-[640px] px-6 py-10">
        <h1 className="mb-2 text-fluid-title">AI notes</h1>
        <p className="mb-7 text-sm text-muted-foreground">
          Notes and transcripts generated after sessions where AI notes were enabled.
        </p>

        {notes.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {notes.isError && <p className="text-sm text-muted-foreground">Couldn&apos;t load your AI notes.</p>}
        {notes.isSuccess && notes.data.length === 0 && (
          <EmptyState
            title="No AI notes yet"
            description="Turn them on in your profile and they'll show up here after your next session."
            action={
              <Link href="/profile" className="text-sm font-semibold text-primary">
                Turn on AI notes
              </Link>
            }
          />
        )}

        {notes.data && notes.data.length > 0 && (
          <Card className="p-5">
            {notes.data.map((delivery) => (
              <ListRow
                key={delivery.id}
                href={`/ai-notes/${delivery.id}`}
                title={<span className="capitalize">{delivery.referenceType} session</span>}
                meta={new Date(delivery.createdAt).toLocaleDateString(intlLocale(), { month: "short", day: "numeric", year: "numeric" })}
                trailing={<Pill tone={STATUS_TONE[delivery.status]}>{STATUS_LABEL[delivery.status]}</Pill>}
              />
            ))}
          </Card>
        )}
      </div>
    </PageTransition>
  );
}
