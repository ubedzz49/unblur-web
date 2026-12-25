"use client";

import shared from "@/app/shared.module.css";
import { expertiseKindLabel } from "@/lib/admin-labels";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, PillTabs, ConfirmModal } from "@/components/admin/AdminKit";
import {
  useAddAdminExpertise,
  useAdminExpertiseOptions,
  useImportAdminExpertise,
  useRemoveAdminExpertise,
} from "@/lib/queries/admin";
import { modalInputStyle, modalCancelStyle, modalConfirmStyle, ConfirmModalShell } from "./shared";

export function TaxonomySection() {
  const { showToast } = useToast();
  const options = useAdminExpertiseOptions();
  const addExpertise = useAddAdminExpertise();
  const importExpertise = useImportAdminExpertise();
  const removeExpertise = useRemoveAdminExpertise();

  const [typeTab, setTypeTab] = useState<"all" | "academic" | "competitive" | "corporate">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [levelName, setLevelName] = useState("");
  const [importJson, setImportJson] = useState("");
  const [removeBusyId, setRemoveBusyId] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<{ levelId: string; label: string } | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    try {
      await addExpertise.mutateAsync({ subjectName, levelName: levelName || undefined });
      showToast("Topic added");
      setSubjectName("");
      setLevelName("");
      setShowAdd(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't add that topic — try again.", "error");
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    let nodes: { subjectName: string; levelName?: string }[];
    try {
      nodes = JSON.parse(importJson);
      if (!Array.isArray(nodes)) throw new Error("not an array");
    } catch {
      showToast('Invalid JSON — expected an array like [{"subjectName": "...", "levelName": "..."}]', "error");
      return;
    }
    try {
      const result = await importExpertise.mutateAsync(nodes);
      showToast(`Imported ${result.created.length} topic(s)${result.failed.length ? `, ${result.failed.length} failed` : ""}`);
      setImportJson("");
      setShowImport(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Import failed — try again.", "error");
    }
  }

  async function handleRemove() {
    if (!pendingRemove) return;
    setRemoveBusyId(pendingRemove.levelId);
    try {
      await removeExpertise.mutateAsync(pendingRemove.levelId);
      showToast("Topic removed");
      setPendingRemove(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Couldn't remove that topic — try again.", "error");
    } finally {
      setRemoveBusyId(null);
    }
  }

  const rows = (options.data ?? []).flatMap((type) =>
    type.levels.map((level) => ({ type, level })),
  ).filter(({ type }) => typeTab === "all" || type.type.toLowerCase() === typeTab);

  return (
    <div>
      <PageHeader
        title="Taxonomy"
        actions={
          <>
            <Button type="button" variant="secondary" style={{ width: "auto" }} onClick={() => setShowImport(true)}>
              Bulk import JSON
            </Button>
            <Button type="button" style={{ width: "auto" }} onClick={() => setShowAdd(true)}>
              Add entry
            </Button>
          </>
        }
      />

      <PillTabs
        tabs={[
          { key: "all", label: "All" },
          { key: "academic", label: "Academic" },
          { key: "competitive", label: "Competitive" },
          { key: "corporate", label: "Corporate" },
        ]}
        active={typeTab}
        onChange={setTypeTab}
      />

      {options.isLoading && <Skeleton height={200} />}
      {options.isError && <p className={shared.error}>Couldn&apos;t load taxonomy.</p>}
      {options.isSuccess && (
        <div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: 14, background: "var(--surface)", padding: "4px 12px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>Subject</th>
                <th style={{ padding: 8 }}>Category</th>
                <th style={{ padding: 8 }}>Level</th>
                <th style={{ padding: 8 }} />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ type, level }) => (
                <tr key={level.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}>{type.name}</td>
                  <td style={{ padding: 8 }} className={shared.muted}>
                    {expertiseKindLabel(type.type)}
                  </td>
                  <td style={{ padding: 8 }}>{level.name}</td>
                  <td style={{ padding: 8 }}>
                    <Button
                      type="button"
                      variant="secondary"
                      style={{ width: "auto" }}
                      disabled={removeBusyId === level.id}
                      onClick={() => setPendingRemove({ levelId: level.id, label: `${type.name} — ${level.name}` })}
                    >
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className={shared.muted}>No entries in this category.</p>}
        </div>
      )}

      {showAdd && (
        <ConfirmModalShell title="Add a taxonomy entry" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleAdd}>
            <input
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="Subject, exam, or skill, e.g. Economics"
              required
              style={modalInputStyle}
            />
            <input
              value={levelName}
              onChange={(e) => setLevelName(e.target.value)}
              placeholder="Level, e.g. Class 11, or Quant, or Mid"
              style={modalInputStyle}
            />
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={() => setShowAdd(false)} style={modalCancelStyle}>
                Cancel
              </button>
              <button type="submit" disabled={addExpertise.isPending} style={modalConfirmStyle()}>
                {addExpertise.isPending ? "Adding…" : "Add entry"}
              </button>
            </div>
          </form>
        </ConfirmModalShell>
      )}

      {showImport && (
        <ConfirmModalShell title="Bulk import via JSON" onClose={() => setShowImport(false)}>
          <form onSubmit={handleImport}>
            <textarea
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='[{"subjectName": "Marine Biology", "levelName": "Intro"}]'
              rows={6}
              style={{ ...modalInputStyle, fontFamily: "monospace", fontSize: 12 }}
            />
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={() => setShowImport(false)} style={modalCancelStyle}>
                Cancel
              </button>
              <button type="submit" disabled={importExpertise.isPending} style={modalConfirmStyle()}>
                {importExpertise.isPending ? "Importing…" : "Import"}
              </button>
            </div>
          </form>
        </ConfirmModalShell>
      )}

      <ConfirmModal
        open={pendingRemove !== null}
        title="Remove this entry"
        body={`This removes "${pendingRemove?.label}" and untags it from every user who currently has it, this cannot be undone. If this is a duplicate of another entry, consider that those users will lose the tag entirely rather than being moved.`}
        confirmLabel="Remove and untag everyone"
        danger
        busy={removeBusyId === pendingRemove?.levelId}
        onConfirm={handleRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </div>
  );
}
