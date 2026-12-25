"use client";

import { formatScore } from "@/lib/score";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useMe, useMyStats, useUpdateProfile, useUploadProfilePhoto } from "@/lib/queries/users";
import { useToast } from "@/components/ui/Toast";
import { ProfileCardSkeleton } from "@/components/ui/Skeleton";
import { PageTransition } from "@/components/ui/PageTransition";
import { Avatar } from "@/components/ui/Avatar";
import { ExpertisePicker } from "@/components/ExpertisePicker";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useTranslation } from "@/lib/i18n/context";
import { Card, ProgressMeter, SectionLabel, StatStrip } from "@/components/scoreboard/kit";
import { AboutYouPicker } from "@/components/AboutYouPicker";
import { LookPicker } from "@/components/LookPicker";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api";
import { intlLocale } from "@/lib/i18n/intl-locale";
import { CreditsCard } from "@/components/CreditsCard";
import { SharingSettings } from "@/components/SharingSettings";

/** Merges what the app used to split into separate Profile and Settings pages into
 * ONE dashboard per profile-dashboard.html: identity header, stat strip, eligibility
 * card (both seminar conditions + both GD conditions), expertise tags, and a settings
 * block. /settings itself now just redirects here (see settings/page.tsx) -- there's
 * nothing settings-specific left that doesn't belong on this one page. */
export default function ProfilePage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const me = useMe();
  const myStats = useMyStats();
  const updateProfile = useUpdateProfile();
  const uploadPhoto = useUploadProfilePhoto();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | undefined>(undefined);
  const [syncedProfileId, setSyncedProfileId] = useState<string | null>(null);

  if (me.data && me.data.id !== syncedProfileId) {
    setSyncedProfileId(me.data.id);
    setName(me.data.name ?? "");
    setBio(me.data.bio ?? "");
    setUsername(me.data.username);
  }

  if (me.isLoading) {
    return (
      <PageTransition>
        <div className="mx-auto max-w-[900px] px-6 py-10">
          <ProfileCardSkeleton />
        </div>
      </PageTransition>
    );
  }

  if (me.isError || !me.data) {
    return (
      <PageTransition>
        <p className="px-6 py-10 text-destructive">
          Couldn&apos;t load your profile. Try refreshing the page.
        </p>
      </PageTransition>
    );
  }

  const stats = myStats.data;
  const minutesResolved = stats?.minutesResolved ?? 0;
  const avgRating = stats?.avgRating ?? 0;
  const minutesListener = stats?.minutesListener ?? 0;
  const gdPoints = stats?.gdPoints ?? 0;
  const eligibility = stats?.eligibility;

  const seminarMinutesMet = minutesResolved >= 300;
  const seminarRatingMet = avgRating >= 3.5;
  const canHostSeminar = eligibility?.canHostSeminar ?? (seminarMinutesMet && seminarRatingMet);
  const canOrganizeGD = eligibility?.canOrganizeGD ?? minutesResolved >= 100;
  const canAttendGD = eligibility?.canAttendGD ?? minutesListener >= 50;

  async function handleSaveIdentity(e: React.FormEvent) {
    e.preventDefault();
    setUsernameError(undefined);
    try {
      await updateProfile.mutateAsync({ name, bio, username });
      setEditing(false);
      showToast(t("common.saved"));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 409)) {
        setUsernameError(err.message);
        return;
      }
      showToast("Couldn't save that — try again.", "error");
    }
  }

  async function handlePhotoSelected(file: File) {
    try {
      const publicUrl = await uploadPhoto.mutateAsync(file);
      await updateProfile.mutateAsync({ photoUrl: publicUrl });
      showToast("Photo updated");
    } catch {
      showToast("Couldn't upload that photo — try again.", "error");
    }
  }

  async function handleToggleAiNotes() {
    try {
      await updateProfile.mutateAsync({ aiNotesAndTranscriptsEnabled: !me.data!.aiNotesAndTranscriptsEnabled });
    } catch {
      showToast("Couldn't update that — try again.", "error");
    }
  }

  function handleLogout() {
    logout();
    router.push("/");
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-[900px] px-6 py-10">
        {/* Identity header */}
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar
              photoUrl={me.data.photoUrl}
              name={me.data.name}
              uploading={uploadPhoto.isPending}
              onFileSelected={handlePhotoSelected}
              onInvalidFile={(message) => showToast(message, "error")}
            />
            <div>
              <h1 className="text-fluid-title">
                {me.data.name || "Your profile"}
              </h1>
              <p className="text-[13.5px] text-muted-foreground">
                {me.data.email ?? me.data.phone ?? `Member since ${new Date(me.data.createdAt).toLocaleDateString(intlLocale(), { month: "long", year: "numeric" })}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded-lg border border-border px-4.5 py-2.5 text-[13px] text-foreground"
          >
            {editing ? "Cancel" : "Edit profile"}
          </button>
        </div>

        {editing && (
          <Card className="mb-8 p-5">
            <form onSubmit={handleSaveIdentity}>
              <label className="mb-1.5 block text-xs text-muted-foreground" htmlFor="profile-username">Username</label>
              <input
                id="profile-username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setUsernameError(undefined);
                }}
                placeholder="lowercase letters, numbers, hyphens"
                className="mb-1 w-full rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm text-foreground"
              />
              {usernameError && (
                <p className="mb-3 text-xs text-destructive">{usernameError}</p>
              )}
              {!usernameError && <p className="mb-4 text-xs text-muted-foreground">Others find you by this — must be unique.</p>}
              <label className="mb-1.5 block text-xs text-muted-foreground" htmlFor="profile-name">Name</label>
              <input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mb-4 w-full rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm text-foreground"
              />
              <label className="mb-1.5 block text-xs text-muted-foreground" htmlFor="profile-bio">Bio</label>
              <textarea
                id="profile-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="mb-4 w-full rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm text-foreground"
              />
              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="rounded-lg px-4.5 py-2.5 text-sm font-semibold"
                style={{ background: "var(--violet)", color: "var(--ink-strong)" }}
              >
                Save changes
              </button>
            </form>
          </Card>
        )}

        {/* Stat strip */}
        <StatStrip
          className="mb-9"
          stats={[
            { value: minutesResolved, label: "minutes resolved" },
            { value: stats && stats.ratingCount > 0 ? avgRating.toFixed(1) : "—", label: "average rating" },
            { value: minutesListener, label: "minutes as listener" },
            { value: formatScore(gdPoints), label: "GD score" },
          ]}
        />

        {/* Eligibility */}
        <SectionLabel>Eligibility</SectionLabel>
        <Card className="mb-9 p-5.5">
          <EligibilityRow
            label="Host a seminar"
            met={canHostSeminar}
            statusText={canHostSeminar ? "Eligible" : `Needs both: ${minutesResolved} / 300 min, ${avgRating.toFixed(1)} / 3.5 rating`}
            pct={Math.min(100, Math.min((minutesResolved / 300) * 100, seminarRatingMet ? 100 : (avgRating / 3.5) * 100))}
          />
          <EligibilityRow
            label="Organize a group discussion"
            met={canOrganizeGD}
            statusText={canOrganizeGD ? "Eligible, 100 min required" : `${minutesResolved} / 100 min resolved`}
            pct={Math.min(100, (minutesResolved / 100) * 100)}
          />
          <EligibilityRow
            label="Join a group discussion"
            met={canAttendGD}
            statusText={canAttendGD ? "Eligible, 50 listener min required" : `${minutesListener} / 50 listener min`}
            pct={Math.min(100, (minutesListener / 50) * 100)}
            last
          />
        </Card>

        {/* Teach-to-learn credits */}
        <SectionLabel>Teach-to-learn credits</SectionLabel>
        <CreditsCard />

        {/* Sharing */}
        <SectionLabel>Sharing</SectionLabel>
        <SharingSettings me={me.data} />

        {/* Expertise */}
        <SectionLabel>Your expertise</SectionLabel>
        <div className="mb-9">
          <ExpertisePicker />
        </div>

        {/* Look */}
        <SectionLabel>Your look</SectionLabel>
        <Card className="mb-4 p-5">
          <AboutYouPicker />
        </Card>
        <Card className="mb-9 p-5">
          <LookPicker />
        </Card>

        {/* Settings */}
        <SectionLabel>Settings</SectionLabel>
        <Card className="mb-4 p-1.5">
          <SettingRow title="AI notes and transcripts" desc="Applies to future sessions only, not ones already completed.">
            <button
              type="button"
              role="switch"
              aria-label="AI notes and transcripts"
              aria-checked={me.data.aiNotesAndTranscriptsEnabled}
              onClick={handleToggleAiNotes}
              className="relative h-6 w-10.5 rounded-full transition-colors"
              style={{ background: me.data.aiNotesAndTranscriptsEnabled ? "var(--violet)" : "var(--violet-dim)" }}
            >
              <span
                className="absolute top-0.5 h-5 w-5 rounded-full transition-all"
                style={{ background: "var(--paper)", left: me.data.aiNotesAndTranscriptsEnabled ? 21 : 3 }}
              />
            </button>
          </SettingRow>
          <SettingRow title="Password" desc="Change your account password.">
            <Link href="/change-password" className="text-[13px] font-semibold text-primary">
              Change
            </Link>
          </SettingRow>
          <SettingRow title="Answer clips" desc="Clips made from your sessions, and what they have earned.">
            <Link href="/clips" className="text-[13px] font-semibold text-primary">
              See clips
            </Link>
          </SettingRow>
          <SettingRow title="Family" desc="Optional: link a parent's account, or follow your child's learning.">
            <Link href="/family" className="text-[13px] font-semibold text-primary">
              Open
            </Link>
          </SettingRow>
          <SettingRow title="Payouts" desc="View your payout history and pending holds.">
            <Link href="/requests" className="text-[13px] font-semibold text-primary">
              View
            </Link>
          </SettingRow>
          <SettingRow title="Language" desc="Choose which language Unblur is shown in." last>
            <span />
          </SettingRow>
        </Card>
        <Card className="mb-9 p-5">
          <LanguagePicker />
        </Card>

        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg border border-border px-4.5 py-2.5 text-sm text-destructive"
        >
          {t("settings.logout")}
        </button>
      </div>
    </PageTransition>
  );
}

function EligibilityRow({
  label,
  met,
  statusText,
  pct,
  last,
}: {
  label: string;
  met: boolean;
  statusText: string;
  pct: number;
  last?: boolean;
}) {
  return (
    <div className={last ? "" : "mb-5"}>
      <div className="mb-2 flex justify-between text-[13.5px]">
        <span>{label}</span>
        <span className={cn("text-xs", met ? "text-[color:var(--green)]" : "text-muted-foreground")}>{statusText}</span>
      </div>
      <ProgressMeter value={pct} max={100} tone={met ? "success" : "gold"} />
    </div>
  );
}

function SettingRow({ title, desc, children, last }: { title: string; desc: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 px-4 py-4", !last && "border-b border-border")}>
      <div>
        <h4 className="mb-1 text-sm font-semibold">{title}</h4>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      {children}
    </div>
  );
}
