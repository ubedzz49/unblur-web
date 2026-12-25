"use client";

import { useState } from "react";
import { PageTransition } from "@/components/ui/PageTransition";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, SectionLabel } from "@/components/scoreboard/kit";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api";
import type { FamilyLink } from "@/lib/api-family";
import {
  useChildOverview,
  useCreateParentInvite,
  useLinkChild,
  useMyChildren,
  useMyParents,
  useRemoveChild,
  useRemoveParent,
  useSetMonthlyLimit,
  useSetShareNotes,
} from "@/lib/queries/family";
import { formatPrice, formatRupees } from "@/lib/money";
import { intlLocale } from "@/lib/i18n/intl-locale";

const personName = (p: FamilyLink["parent"]) => p?.name ?? p?.username ?? "Unknown";

// The optional parent view. A learner can link up to two parents with a one-time code; a parent
// sees sessions, spending and (if shared) notes, and can set a monthly limit. Either side can
// remove the link at any time.
export default function FamilyPage() {
  const children = useMyChildren();
  const parents = useMyParents();
  return (
    <PageTransition>
      <section className="mx-auto max-w-[820px] px-5 py-10">
        <h1 className="text-fluid-title">Family</h1>
        <p className="mb-8 max-w-[62ch] text-sm text-muted-foreground">
          Optional. Link a parent&apos;s account to yours so they can see your sessions and spending. Nothing is shared
          unless you link, and either of you can remove the link at any time.
        </p>

        <SectionLabel>Your parents</SectionLabel>
        <ParentsSection links={parents.data ?? []} loading={parents.isLoading} />

        <SectionLabel>Children you follow</SectionLabel>
        <LinkChildForm />
        {children.data && children.data.length > 0
          ? children.data.map((link) => <ChildPanel key={link.id} link={link} />)
          : !children.isLoading && <p className="mb-8 text-xs text-muted-foreground">No children linked yet.</p>}
      </section>
    </PageTransition>
  );
}

function ParentsSection({ links, loading }: { links: FamilyLink[]; loading: boolean }) {
  const { showToast } = useToast();
  const createInvite = useCreateParentInvite();
  const setShareNotes = useSetShareNotes();
  const removeParent = useRemoveParent();
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);

  async function handleInvite() {
    try {
      setInvite(await createInvite.mutateAsync());
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Couldn't make a code — try again.", "error");
    }
  }

  return (
    <Card className="mb-9 p-5">
      {loading ? null : links.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">No parent is linked to your account.</p>
      ) : (
        <ul className="mb-4 divide-y divide-border">
          {links.map((link) => (
            <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="text-sm font-semibold" translate="no">{personName(link.parent)}</span>
              <span className="flex items-center gap-3 text-xs text-muted-foreground">
                Share my AI notes summaries
                <Switch
                  label="Share my AI notes summaries"
                  checked={link.shareNotes}
                  onChange={() => setShareNotes.mutate({ linkId: link.id, shareNotes: !link.shareNotes })}
                />
                <button type="button" className="text-destructive" onClick={() => removeParent.mutate(link.id)}>
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {invite ? (
        <div className="rounded-lg border border-border p-4">
          <p className="mb-1 text-xs text-muted-foreground">Give this code to your parent. They enter it on their own Family page.</p>
          <p className="num text-2xl font-bold tracking-[0.2em]" translate="no" data-testid="parent-code">
            {invite.code}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Works once, until {new Date(invite.expiresAt).toLocaleString(intlLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.
          </p>
        </div>
      ) : (
        links.length < 2 && (
          <Button type="button" variant="secondary" style={{ width: "auto" }} onClick={handleInvite}>
            Link a parent
          </Button>
        )
      )}
    </Card>
  );
}

function LinkChildForm() {
  const { showToast } = useToast();
  const link = useLinkChild();
  const [code, setCode] = useState("");
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await link.mutateAsync(code);
      setCode("");
      showToast("Linked");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "That code didn't work — try again.", "error");
    }
  }
  return (
    <form onSubmit={handleSubmit} className="mb-5 flex max-w-[420px] items-end gap-2">
      <label className="flex-1 text-xs text-muted-foreground">
        Your child&apos;s code
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. K7MPQ2RX"
          maxLength={12}
          className="mt-1.5 w-full rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm tracking-widest text-foreground"
        />
      </label>
      <Button type="submit" style={{ width: "auto" }} disabled={code.trim().length < 6 || link.isPending}>
        Link
      </Button>
    </form>
  );
}

function ChildPanel({ link }: { link: FamilyLink }) {
  const overview = useChildOverview(link.id);
  const setLimit = useSetMonthlyLimit();
  const removeChild = useRemoveChild();
  const { showToast } = useToast();
  const [limitInput, setLimitInput] = useState(link.monthlyLimitCents === null ? "" : String(link.monthlyLimitCents / 100));

  async function saveLimit() {
    const rupees = limitInput.trim() === "" ? null : Number(limitInput);
    if (rupees !== null && (!Number.isFinite(rupees) || rupees < 0)) return showToast("Enter an amount in rupees, or leave it empty for no limit.", "error");
    try {
      await setLimit.mutateAsync({ linkId: link.id, limitCents: rupees === null ? null : Math.round(rupees * 100) });
      showToast("Limit saved");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Couldn't save that — try again.", "error");
    }
  }

  const o = overview.data;
  return (
    <Card className="mb-6 p-5" data-testid="child-panel">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold" translate="no">{personName(link.child)}</h3>
        <button type="button" className="text-xs text-destructive" onClick={() => removeChild.mutate(link.id)}>
          Remove link
        </button>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border p-4">
          <p className="text-xs text-muted-foreground">Spent this month</p>
          <p className="num text-xl font-bold">{o?.spend ? formatRupees(o.spend.monthCents) : "—"}</p>
          {o?.spend?.limitCents != null && (
            <p className="text-xs text-muted-foreground">of a {formatRupees(o.spend.limitCents)} limit</p>
          )}
        </div>
        <div className="rounded-lg border border-border p-4">
          <p className="mb-1.5 text-xs text-muted-foreground">Monthly limit (₹, empty for none)</p>
          <div className="flex gap-2">
            <input
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              inputMode="numeric"
              placeholder="No limit"
              className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground"
            />
            <Button type="button" variant="secondary" style={{ width: "auto" }} onClick={saveLimit}>
              Save
            </Button>
          </div>
        </div>
      </div>

      <h4 className="mb-2 text-sm font-semibold">Recent sessions</h4>
      {overview.isLoading ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : !o?.sessions ? (
        <p className="text-xs text-muted-foreground">Sessions can&apos;t be shown just now.</p>
      ) : o.sessions.length === 0 ? (
        <p className="text-xs text-muted-foreground">No sessions yet.</p>
      ) : (
        <ul className="mb-5 divide-y divide-border text-[13px]">
          {o.sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2.5">
              <span className="min-w-0">
                <span className="font-medium">{s.doubtTitle ?? "A doubt"}</span>
                <span className="block text-xs text-muted-foreground">
                  {new Date(s.scheduledAt).toLocaleString(intlLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  {" · "}
                  {s.durationMins} min with <span translate="no">{s.resolverName ?? "a helper"}</span>
                </span>
              </span>
              <span className="text-right">
                <span className="num font-semibold">{formatPrice(s.amountCents, s.paymentMethod)}</span>
                <span className="block text-xs text-muted-foreground">{sessionStatus(s.status)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <h4 className="mb-2 text-sm font-semibold">AI notes</h4>
      {!o?.notesShared ? (
        <p className="text-xs text-muted-foreground">Not shared. Your child can choose to share notes summaries with you.</p>
      ) : !o.notes || o.notes.length === 0 ? (
        <p className="text-xs text-muted-foreground">No notes yet.</p>
      ) : (
        <ul className="grid gap-2 text-[13px]">
          {o.notes.map((n) => (
            <li key={n.id} className="rounded-lg border border-border p-3">
              {n.summary}
            </li>
          ))}
        </ul>
      )}
      {overview.isError && <EmptyState title="Couldn't load this" description="Try again in a minute." />}
    </Card>
  );
}

function sessionStatus(status: string) {
  return { scheduled: "Booked", completed: "Done", cancelled: "Cancelled", missed: "Helper didn't come, refunded" }[status] ?? status;
}
