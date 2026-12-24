"use client";

import Link from "next/link";
import { ArrowRight, Clock, Layers, PlusCircle, Presentation, Sparkles, Star, Users } from "lucide-react";
import { useMe, useMyStats } from "@/lib/queries/users";
import { useMyExpertise } from "@/lib/queries/expertise";
import { useFeed, useMyDoubts } from "@/lib/queries/doubts";
import { useHydrated } from "@/lib/use-hydrated";
import { badges, encouragement, nextBadge, timeOfDayGreeting } from "@/lib/journey";
import { useGds } from "@/lib/queries/gds";
import { useMyBookings } from "@/lib/queries/resolution";
import { useNotifications } from "@/lib/queries/notifications";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageTransition } from "@/components/ui/PageTransition";
import { Card, LiveDot, SectionLabel, StatTile } from "@/components/scoreboard/kit";
import { useTranslation } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/dictionaries";
import { relativeTime } from "@/lib/relative-time";
import { isUpcomingBooking } from "@/lib/meeting-window";
import { intlLocale } from "@/lib/i18n/intl-locale";

const ACTIONS: { href: string; labelKey: TranslationKey; descKey: TranslationKey; icon: typeof PlusCircle; primary?: boolean }[] = [
  { href: "/doubts/new", labelKey: "home.postDoubt", descKey: "home.postDoubtDesc", icon: PlusCircle, primary: true },
  { href: "/feed", labelKey: "home.resolveDoubts", descKey: "home.resolveDoubtsDesc", icon: Layers },
  { href: "/gds", labelKey: "home.joinGd", descKey: "home.joinGdDesc", icon: Users },
  { href: "/seminars", labelKey: "home.seminars", descKey: "home.seminarsDesc", icon: Presentation },
];

export default function HomePage() {
  const me = useMe();
  const myStats = useMyStats();
  const myExpertise = useMyExpertise();
  const { t } = useTranslation();
  const expertiseLevelIds = (myExpertise.data ?? []).map((e) => e.expertiseLevelId);
  const feed = useFeed(expertiseLevelIds);
  const gds = useGds(false);
  const notifications = useNotifications({ limit: 5 });
  const postedBookings = useMyBookings("poster", "scheduled");
  const resolvingBookings = useMyBookings("resolver", "scheduled");

  const firstName = me.data?.name?.trim().split(" ")[0];
  const myDoubts = useMyDoubts(me.data?.id);
  const attended = useMyBookings("poster", "completed");
  // the server renders this page too, in its own time zone: greet by the clock only once in the
  // browser, so the two renders agree
  const hydrated = useHydrated();
  const now = new Date();
  const greeting = hydrated ? timeOfDayGreeting(now.getHours()) : { text: "Welcome back", emoji: "👋" };
  const dayNumber = Math.floor(now.getTime() / 86_400_000);
  const heroEmoji =
    me.data?.ageGroup === "under13" ? "🦄" : me.data?.ageGroup === "13to17" ? "⚡" : me.data?.persona === "mentor" ? "🌱" : "✨";
  const journeyBadges = badges({
    doubtsPosted: myDoubts.data?.length ?? 0,
    sessionsAttended: attended.data?.length ?? 0,
    minutesResolved: myStats.data?.minutesResolved ?? 0,
    ratingCount: myStats.data?.ratingCount ?? 0,
    avgRating: myStats.data?.avgRating ?? 0,
    gdPoints: myStats.data?.gdPoints ?? 0,
    minutesListener: myStats.data?.minutesListener ?? 0,
  });
  const next = nextBadge(journeyBadges);
  const liveGd = gds.data?.find((g) => g.status === "live");
  const exactMatches = (feed.data ?? []).filter((d) => d.matchType === "exact").slice(0, 3);

  const upcomingBookings = [...(postedBookings.data ?? []), ...(resolvingBookings.data ?? [])]
    .filter((b) => isUpcomingBooking(b))
    .sort((a, b) => new Date(a.slotAt).getTime() - new Date(b.slotAt).getTime())
    .slice(0, 4);
  const recentNotifications = (notifications.data ?? []).slice(0, 5);

  return (
    <PageTransition>
      <div className="space-y-8 py-8">
        <section>
          {me.isLoading ? (
            <Skeleton width="100%" height={168} style={{ borderRadius: 24 }} />
          ) : (
            <div
              className="relative overflow-hidden rounded-3xl border p-6 sm:p-8"
              style={{
                borderColor: "var(--line)",
                background:
                  "radial-gradient(120% 140% at 100% 0%, color-mix(in oklab, var(--violet) 28%, transparent) 0%, transparent 55%), radial-gradient(90% 120% at 0% 100%, color-mix(in oklab, var(--gold) 18%, transparent) 0%, transparent 60%), var(--surface)",
              }}
            >
              <p className="text-sm font-semibold text-muted-foreground">
                {greeting.text} <span aria-hidden>{greeting.emoji}</span>
              </p>
              <h1 className="text-fluid-title mt-1">{firstName ? `Hi ${firstName}!` : "Hi there!"}</h1>
              <p className="mt-2 max-w-xl text-[15px] text-muted-foreground">
                {encouragement(me.data?.ageGroup, me.data?.persona, dayNumber)}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link
                  href="/doubts/new"
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-sm transition-transform hover:-translate-y-0.5"
                  style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
                >
                  <PlusCircle className="h-4.5 w-4.5" /> Ask a doubt
                </Link>
                <Link
                  href="/feed"
                  className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold transition-transform hover:-translate-y-0.5"
                  style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}
                >
                  <Layers className="h-4.5 w-4.5" /> Help someone
                </Link>
              </div>
              <span
                aria-hidden
                className="pointer-events-none absolute -end-2 -top-3 hidden select-none text-[120px] leading-none opacity-90 sm:block"
              >
                {heroEmoji}
              </span>
            </div>
          )}
        </section>

        {myStats.isSuccess && (
          <section>
            <SectionLabel>Your journey</SectionLabel>
            <Card className="p-5">
              {next ? (
                <p className="mb-4 text-sm">
                  <span className="font-semibold">Next badge:</span>{" "}
                  <span aria-hidden>{next.emoji}</span> {next.name} <span className="text-muted-foreground">· {next.desc}</span>
                </p>
              ) : (
                <p className="mb-4 text-sm font-semibold">You&apos;ve earned every badge. Legend! 🏆</p>
              )}
              <div className="flex flex-wrap gap-2.5" aria-label="Badges">
                {journeyBadges.map((b) => (
                  <div
                    key={b.id}
                    title={`${b.name}: ${b.desc}`}
                    className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"
                    style={
                      b.earned
                        ? { borderColor: "transparent", background: "var(--violet-dim)", color: "var(--paper)" }
                        : { borderColor: "var(--line)", color: "var(--dim)", filter: "grayscale(1)", opacity: 0.6 }
                    }
                  >
                    <span aria-hidden className="text-base">
                      {b.emoji}
                    </span>
                    {b.name}
                    {!b.earned && <span className="sr-only"> (not earned yet)</span>}
                  </div>
                ))}
              </div>
              {(myStats.data.minutesResolved > 0 || me.data?.persona === "mentor") && (
                <Link href="/profile" className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <StatTile label={t("profile.minutesResolved")} value={myStats.data.minutesResolved} icon={Clock} accent />
                  <StatTile
                    label={t("profile.avgRating")}
                    value={myStats.data.ratingCount > 0 ? myStats.data.avgRating.toFixed(1) : "—"}
                    icon={Star}
                  />
                  <StatTile label={t("profile.communicationScore")} value={myStats.data.gdPoints.toFixed(1)} icon={Sparkles} />
                </Link>
              )}
            </Card>
          </section>
        )}

        <section>
          <SectionLabel>{t("home.getStarted")}</SectionLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {ACTIONS.map((a) => {
              const Icon = a.icon;
              return (
                <Link key={a.href} href={a.href}>
                  <Card interactive className={`h-full p-4 ${a.primary ? "border-primary/40 bg-primary/5" : ""}`}>
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        a.primary ? "bg-primary text-primary-foreground" : "bg-elevated text-foreground"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="mt-3 text-sm font-semibold">{t(a.labelKey)}</div>
                    <div className="mt-0.5 text-xs leading-snug text-muted-foreground">{t(a.descKey)}</div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Card className="p-4">
            <SectionLabel>{t("home.recentActivity")}</SectionLabel>
            <p className="-mt-2 mb-3 text-xs text-muted-foreground">{t("home.recentActivityDesc")}</p>
            {recentNotifications.length > 0 ? (
              <div>
                {recentNotifications.map((n) => (
                  <div key={n.id} className="flex items-start gap-3 border-t border-border py-3 first:border-t-0 first:pt-0">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-muted-foreground/30" : "bg-primary"}`}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{n.title}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{relativeTime(n.createdAt)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">{t("home.noActivity")}</p>
            )}
          </Card>

          <Card className="p-4">
            <SectionLabel>{t("home.upcoming")}</SectionLabel>
            <p className="-mt-2 mb-3 text-xs text-muted-foreground">{t("home.upcomingDesc")}</p>
            {upcomingBookings.length > 0 ? (
              <div>
                {upcomingBookings.map((b) => (
                  <Link
                    key={b.id}
                    href={`/bookings/${b.id}/payment`}
                    className="flex items-center justify-between gap-3 border-t border-border py-3 first:border-t-0 first:pt-0"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{b.durationMins} min session</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(b.slotAt).toLocaleString(intlLocale(), { weekday: "short", hour: "numeric", minute: "2-digit" })}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-2 text-sm text-muted-foreground">{t("home.noUpcoming")}</p>
            )}
          </Card>
        </section>

        {liveGd && (
          <section>
            <SectionLabel>{t("home.happeningNow")}</SectionLabel>
            <Link href={`/gds/${liveGd.id}`}>
              <Card interactive className="overflow-hidden">
                <div className="flex items-center gap-2 border-b border-border bg-destructive/10 px-4 py-2 text-destructive">
                  <LiveDot />
                  <span className="text-xs font-semibold uppercase tracking-wide">{t("home.liveGd")}</span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <h3 className="text-pretty text-sm font-bold leading-snug" translate="no">{liveGd.topic}</h3>
                    <div className="mt-1 text-xs text-muted-foreground">{liveGd.durationMins} min</div>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <ArrowRight className="h-4.5 w-4.5" />
                  </span>
                </div>
              </Card>
            </Link>
          </section>
        )}

        {exactMatches.length > 0 && (
          <section>
            <SectionLabel
              action={
                <Link href="/feed" className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                  {t("home.seeAll")} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {t("home.matchedToYou")}
            </SectionLabel>
            <div className="space-y-3">
              {exactMatches.map((d) => (
                <Link key={d.id} href={`/doubts/${d.id}/resolve`}>
                  <Card interactive className="p-4">
                    <h3 className="text-sm font-bold leading-snug" translate="no">{d.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground" translate="no">{d.description}</p>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </PageTransition>
  );
}
