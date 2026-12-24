"use client";

import { formatAvgRating } from "@/lib/format-rating";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageTransition } from "@/components/ui/PageTransition";
import { DoubtCardSkeleton } from "@/components/ui/Skeleton";
import { useMyExpertise, useExpertiseOptions } from "@/lib/queries/expertise";
import { useFeed, useMyDoubts } from "@/lib/queries/doubts";
import { useMe, useMyStats } from "@/lib/queries/users";
import { useResolutionRequests, useResolutionRequestsForDoubt } from "@/lib/queries/resolution";
import { DoubtRequestsModal } from "@/components/DoubtRequestsModal";
import { Doubt, ExpertiseTypeOption } from "@/lib/api";
import { formatExpertiseLabel } from "@/lib/expertise-format";
import { relativeTime } from "@/lib/relative-time";
import { EmptyState, Tabs } from "@/components/scoreboard/kit";

const STATUS_LABEL: Record<Doubt["status"], string> = {
  open: "Open",
  resolved: "Resolved",
  closed: "Closed",
};

// One tag color per taxonomy type, exactly as feed-page.html's .tag.academic/.competitive/.corporate
const TYPE_TAG_STYLE: Record<string, React.CSSProperties> = {
  academic: { background: "rgba(127,179,255,0.15)", color: "var(--blue)" },
  competitive: { background: "var(--violet-dim)", color: "var(--violet)" },
  corporate: { background: "rgba(127,217,154,0.15)", color: "var(--green)" },
};

function tagStyle(type: string | undefined): React.CSSProperties {
  return (type && TYPE_TAG_STYLE[type]) || TYPE_TAG_STYLE.competitive;
}

type SubjectTag = { label: string; type: string };

function useSubjectLookup(): Map<string, SubjectTag> {
  const options = useExpertiseOptions();
  return useMemo(() => {
    const map = new Map<string, SubjectTag>();
    for (const type of (options.data ?? []) as ExpertiseTypeOption[]) {
      for (const level of type.levels) {
        map.set(level.id, { label: formatExpertiseLabel(type.name, level.name), type: type.type });
      }
    }
    return map;
  }, [options.data]);
}

function DoubtCard({
  doubt,
  subjects,
  showOfferAction,
  offerSent,
  showRequestsBadge,
  onOpenRequests,
}: {
  doubt: Doubt;
  subjects: SubjectTag[];
  showOfferAction?: boolean;
  offerSent?: boolean;
  showRequestsBadge?: boolean;
  onOpenRequests?: (doubtId: string) => void;
}) {
  const requests = useResolutionRequestsForDoubt(showRequestsBadge ? doubt.id : undefined);
  const requestCount = requests.data?.length ?? 0;
  const primary = subjects[0];

  return (
    <div className="mb-3.5 rounded-2xl border p-5" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {subjects.length > 0 ? (
            subjects.map((s) => (
              <span key={s.label} className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={tagStyle(s.type)}>
                {s.label}
              </span>
            ))
          ) : (
            <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={tagStyle(primary?.type)}>
              General
            </span>
          )}
          {doubt.status !== "open" && (
            <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: "var(--surface-2)", color: "var(--dim)" }}>
              {STATUS_LABEL[doubt.status]}
            </span>
          )}
        </div>
        <span className="shrink-0 text-xs" style={{ color: "var(--dim)" }}>{relativeTime(doubt.createdAt)}</span>
      </div>

      <h3 className="mb-1.5 text-[16px] font-semibold" translate="no">{doubt.title}</h3>
      {doubt.description && (
        <p className="mb-3.5 line-clamp-2 text-[13.5px]" style={{ color: "var(--dim)" }} translate="no">{doubt.description}</p>
      )}

      <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: "var(--line)" }}>
        {showRequestsBadge ? (
          requestCount > 0 ? (
            <button
              type="button"
              className="flex items-center gap-1.5 text-[12.5px]"
              style={{ color: "var(--dim)" }}
              onClick={(e) => {
                e.stopPropagation();
                onOpenRequests?.(doubt.id);
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--green)" }} />
              {requestCount === 1 ? "1 offer so far" : `${requestCount} offers so far`}
            </button>
          ) : (
            <span className="text-[12.5px]" style={{ color: "var(--dim)" }}>Nothing yet</span>
          )
        ) : (
          <span className="flex items-center gap-1.5 text-[12.5px]" style={{ color: "var(--dim)" }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--green)" }} />
            Open doubt
          </span>
        )}
        {showOfferAction && doubt.status === "open" && offerSent && (
          <Link
            href="/requests"
            onClick={(e) => e.stopPropagation()}
            className="text-[12.5px] font-semibold"
            style={{ color: "var(--green)" }}
          >
            Offer sent
          </Link>
        )}
        {showOfferAction && doubt.status === "open" && !offerSent && (
          <Link
            href={`/doubts/${doubt.id}/resolve`}
            onClick={(e) => e.stopPropagation()}
            className="rounded-lg border px-4 py-2 text-[12.5px] font-semibold"
            style={{ borderColor: "var(--violet)", color: "var(--violet)" }}
          >
            Offer to help
          </Link>
        )}
      </div>
    </div>
  );
}

type Tab = "feed" | "mine";

export default function FeedPage() {
  const [tab, setTab] = useState<Tab>("feed");
  const [requestsModalDoubtId, setRequestsModalDoubtId] = useState<string | null>(null);
  const me = useMe();
  const myExpertise = useMyExpertise();
  const myStats = useMyStats();
  const subjectLookup = useSubjectLookup();

  const expertiseLevelIds = useMemo(() => (myExpertise.data ?? []).map((e) => e.expertiseLevelId), [myExpertise.data]);
  const feed = useFeed(expertiseLevelIds);
  const myDoubts = useMyDoubts(me.data?.id);
  // doubts this user already has a pending offer on; the server refuses a second one
  const myPendingOffers = useResolutionRequests({ resolverUserId: me.data?.id, status: "pending" });
  const offeredDoubtIds = useMemo(
    () => new Set((myPendingOffers.data ?? []).map((r) => r.doubtId)),
    [myPendingOffers.data],
  );

  const othersFeed = useMemo(() => (feed.data ?? []).filter((d) => d.authorUserId !== me.data?.id), [feed.data, me.data?.id]);
  const hasNoExpertise = myExpertise.data !== undefined && myExpertise.data.length === 0;

  // sidebar filter counts: one bucket per tagged expertise, sourced from the same
  // feed response so the numbers always match what's actually rendered
  const filterCounts = useMemo(() => {
    return (myExpertise.data ?? []).map((entry) => ({
      levelId: entry.expertiseLevelId,
      // sidebar labels stay short (type name only) -- the full "Type (Level)" label
      // is reserved for the doubt-card tags themselves, so the two never collide
      label: entry.expertiseTypeName,
      count: othersFeed.filter((d) => d.expertiseLevelIds.includes(entry.expertiseLevelId)).length,
    }));
  }, [myExpertise.data, othersFeed]);
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const visibleFeed = useMemo(() => {
    if (activeFilter === "all") return othersFeed;
    return othersFeed.filter((d) => d.expertiseLevelIds.includes(activeFilter));
  }, [othersFeed, activeFilter]);

  function subjectsFor(doubt: Doubt): SubjectTag[] {
    return doubt.expertiseLevelIds.map((id) => subjectLookup.get(id)).filter((s): s is SubjectTag => Boolean(s));
  }

  return (
    <PageTransition>
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_260px]">
        <aside className="hidden border-r px-5 py-7 lg:block" style={{ borderColor: "var(--line)" }}>
          <h4 className="mb-3.5 text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: "var(--dim)" }}>
            Your expertise
          </h4>
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            className="mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13.5px]"
            style={activeFilter === "all" ? { background: "var(--violet-dim)", color: "var(--violet)" } : { color: "var(--paper)" }}
          >
            <span>All matching</span>
            <span className="text-[11.5px]" style={{ color: activeFilter === "all" ? "var(--violet)" : "var(--dim)" }}>{othersFeed.length}</span>
          </button>
          {filterCounts.map((f) => (
            <button
              key={f.levelId}
              type="button"
              onClick={() => setActiveFilter(f.levelId)}
              className="mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13.5px]"
              style={activeFilter === f.levelId ? { background: "var(--violet-dim)", color: "var(--violet)" } : { color: "var(--paper)" }}
            >
              <span className="truncate">{f.label}</span>
              <span className="text-[11.5px]" style={{ color: activeFilter === f.levelId ? "var(--violet)" : "var(--dim)" }}>{f.count}</span>
            </button>
          ))}
        </aside>

        <main className="mx-auto w-full max-w-[640px] px-5 py-7">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h1 className="text-fluid-title">Feed</h1>
            <Link
              href="/doubts/new"
              className="shrink-0 rounded-lg px-4 py-2 text-[13.5px] font-semibold"
              style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
            >
              Post a doubt
            </Link>
          </div>

          <Tabs
            tabs={[
              { key: "feed" as Tab, label: "Feed" },
              { key: "mine" as Tab, label: "My doubts" },
            ]}
            active={tab}
            onChange={setTab}
          />

          <Link
            href="/doubts/new"
            className="mb-5 flex items-center gap-3 rounded-2xl border px-4.5 py-4"
            style={{ borderColor: "var(--line)", background: "var(--surface)" }}
          >
            <span className="h-8 w-8 shrink-0 rounded-full" style={{ background: "var(--violet-dim)" }} />
            <span className="text-sm" style={{ color: "var(--dim)" }}>What&apos;s confusing you right now?</span>
          </Link>

          {tab === "feed" && (
            <>
              {myExpertise.isLoading && (
                <div className="space-y-3">
                  <DoubtCardSkeleton />
                  <DoubtCardSkeleton />
                  <DoubtCardSkeleton />
                </div>
              )}

              {hasNoExpertise && (
                <EmptyState
                  title="Add your expertise to see doubts"
                  description="Your feed shows doubts that match what you know. Tag your first subject or skill to start seeing matches."
                  action={
                    <Link href="/profile" className="inline-block rounded-lg px-4 py-2.5 text-sm font-semibold" style={{ background: "var(--violet)", color: "var(--ink-strong)" }}>
                      Add expertise
                    </Link>
                  }
                />
              )}

              {!hasNoExpertise && !myExpertise.isLoading && feed.isLoading && (
                <div className="space-y-3">
                  <DoubtCardSkeleton />
                  <DoubtCardSkeleton />
                  <DoubtCardSkeleton />
                </div>
              )}

              {!hasNoExpertise && feed.isError && (
                <EmptyState
                  title="Couldn't load your feed"
                  description="Something went wrong reaching the server."
                  action={
                    <button
                      type="button"
                      onClick={() => feed.refetch()}
                      className="rounded-lg px-4 py-2.5 text-sm font-semibold"
                      style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
                    >
                      Try again
                    </button>
                  }
                />
              )}

              {!hasNoExpertise && feed.isSuccess && othersFeed.length === 0 && (
                <EmptyState
                  title="No open doubts in your areas right now"
                  description="Check back soon — we'll show you doubts as they come in for your expertise."
                />
              )}

              {!hasNoExpertise && feed.isSuccess && othersFeed.length > 0 && (
                <div>
                  {visibleFeed.map((doubt) => (
                    <DoubtCard
                      key={doubt.id}
                      doubt={doubt}
                      showOfferAction
                      offerSent={offeredDoubtIds.has(doubt.id)}
                      subjects={subjectsFor(doubt)}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "mine" && (
            <>
              {myDoubts.isLoading && (
                <div className="space-y-3">
                  <DoubtCardSkeleton />
                  <DoubtCardSkeleton />
                </div>
              )}

              {myDoubts.isError && (
                <EmptyState
                  title="Couldn't load your doubts"
                  description="Something went wrong reaching the server."
                  action={
                    <button
                      type="button"
                      onClick={() => myDoubts.refetch()}
                      className="rounded-lg px-4 py-2.5 text-sm font-semibold"
                      style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
                    >
                      Try again
                    </button>
                  }
                />
              )}

              {myDoubts.isSuccess && myDoubts.data.length === 0 && (
                <EmptyState
                  title="You haven't posted a doubt yet"
                  description="Doubts you post show up here so you can track them."
                  action={
                    <Link href="/doubts/new" className="inline-block rounded-lg px-4 py-2.5 text-sm font-semibold" style={{ background: "var(--violet)", color: "var(--ink-strong)" }}>
                      Post a doubt
                    </Link>
                  }
                />
              )}

              {myDoubts.isSuccess && myDoubts.data.length > 0 && (
                <div>
                  {myDoubts.data.map((doubt) => (
                    <DoubtCard
                      key={doubt.id}
                      doubt={doubt}
                      showRequestsBadge
                      onOpenRequests={setRequestsModalDoubtId}
                      subjects={subjectsFor(doubt)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </main>

        <aside className="hidden border-l px-5 py-7 lg:block" style={{ borderColor: "var(--line)" }}>
          <h4 className="mb-3.5 text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: "var(--dim)" }}>
            Your numbers
          </h4>
          <div className="mb-3.5 rounded-xl border p-4" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div className="num text-[22px] font-bold" style={{ color: "var(--violet)" }}>{myStats.data?.minutesResolved ?? "—"}</div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--dim)" }}>minutes resolved</div>
          </div>
          <div className="mb-3.5 rounded-xl border p-4" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div className="num text-[22px] font-bold" style={{ color: "var(--violet)" }}>
              {myStats.data ? formatAvgRating(myStats.data) : "—"}
            </div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--dim)" }}>average rating</div>
          </div>
        </aside>
      </div>

      {requestsModalDoubtId && <DoubtRequestsModal doubtId={requestsModalDoubtId} onClose={() => setRequestsModalDoubtId(null)} />}
    </PageTransition>
  );
}
