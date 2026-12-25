"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnsweredBefore } from "@/components/AnsweredBefore";
import { PageTransition } from "@/components/ui/PageTransition";
import { Button, ButtonStatus } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { DoubtExpertisePicker, SelectedExpertise } from "@/components/DoubtExpertisePicker";
import { Card, SectionLabel } from "@/components/scoreboard/kit";
import { useToast } from "@/components/ui/Toast";
import { useMe } from "@/lib/queries/users";
import { useCreateDoubt } from "@/lib/queries/doubts";

export default function NewDoubtPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const me = useMe();
  const createDoubt = useCreateDoubt();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [expertise, setExpertise] = useState<SelectedExpertise[]>([]);
  const [submitStatus, setSubmitStatus] = useState<ButtonStatus>("idle");

  const isValid = title.trim().length > 0 && expertise.length > 0;

  // clips that already answer this doubt, looked up once the person pauses typing
  const [settledText, setSettledText] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettledText(`${title}\n${description}`.trim()), 700);
    return () => clearTimeout(timer);
  }, [title, description]);
  const clipQuery = useMemo(
    () => (settledText.length >= 12 && expertise.length > 0 ? { text: settledText, expertiseLevelIds: expertise.map((e) => e.levelId) } : null),
    [settledText, expertise],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || !me.data || submitStatus === "loading") return;

    setSubmitStatus("loading");
    try {
      const trimmedDescription = description.trim();
      await createDoubt.mutateAsync({
        authorUserId: me.data.id,
        title: title.trim(),
        description: trimmedDescription || undefined,
        expertiseLevelIds: expertise.map((e) => e.levelId),
      });
      setSubmitStatus("success");
      showToast("Doubt posted");
      router.push("/feed");
    } catch (err) {
      setSubmitStatus("idle");
      showToast(err instanceof Error ? err.message : "Couldn't post that — try again.", "error");
    }
  }

  return (
    <PageTransition>
      <section className="py-8">
        <h1 className="text-fluid-title">Post a doubt</h1>
        <p className="mb-6 max-w-[44ch] text-sm text-muted-foreground">
          Describe what&apos;s confusing you — people who know this subject will see it in their
          feed.
        </p>

        <Card className="max-w-[480px] p-4">
          <form onSubmit={handleSubmit}>
            <fieldset disabled={submitStatus === "loading"} className="m-0 border-0 p-0">
              <Input
                id="doubt-title"
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What's the short version?"
              />
              <Textarea
                id="doubt-description"
                label="Description (optional)"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add any extra detail that might help (optional)."
              />
              <div className="mb-4">
                <SectionLabel>Subject / level</SectionLabel>
                <DoubtExpertisePicker
                  title={title}
                  description={description}
                  value={expertise}
                  onChange={setExpertise}
                />
              </div>
            </fieldset>

            <Button type="submit" status={submitStatus} loadingLabel="Posting…" successLabel="Posted" disabled={!isValid}>
              Post doubt
            </Button>
          </form>
        </Card>
        <div className="max-w-[480px]">
          <AnsweredBefore query={clipQuery} />
        </div>
      </section>
    </PageTransition>
  );
}
