"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useHydrated } from "@/lib/use-hydrated";
import { useMe, useUpdateProfile, useUploadProfilePhoto } from "@/lib/queries/users";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Avatar } from "@/components/ui/Avatar";
import { PageTransition } from "@/components/ui/PageTransition";
import { ExpertisePicker } from "@/components/ExpertisePicker";
import { Logo } from "@/components/Logo";
import { AboutYouPicker } from "@/components/AboutYouPicker";
import shared from "../shared.module.css";
import styles from "./onboarding.module.css";

const TOTAL_STEPS = 4;

export default function OnboardingPage() {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const uploadPhoto = useUploadProfilePhoto();

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const hydrated = useHydrated();

  // wait for hydration: before it, isLoggedIn is false even with a saved token, and
  // redirecting on that sent anyone who reloaded mid-onboarding back to /login
  useEffect(() => {
    if (hydrated && !isLoggedIn) router.replace("/login");
  }, [hydrated, isLoggedIn, router]);

  function finish() {
    router.replace("/home");
  }

  async function handleNameNext(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setStep(2);
      return;
    }
    setSavingName(true);
    try {
      await updateProfile.mutateAsync({ name: name.trim() });
      setStep(2);
    } catch {
      showToast("Couldn't save your name — try again.", "error");
    } finally {
      setSavingName(false);
    }
  }

  async function handlePhotoSelected(file: File) {
    try {
      const publicUrl = await uploadPhoto.mutateAsync(file);
      await updateProfile.mutateAsync({ photoUrl: publicUrl });
      showToast("Looking good!");
    } catch {
      showToast("Couldn't upload that photo — try again.", "error");
    }
  }

  if (!isLoggedIn) return null;

  return (
    <PageTransition className={shared.wrap}>
      <div className="mb-8 flex justify-center pt-6">
        <div className="flex items-center gap-2 text-[18px] font-bold" style={{ fontFamily: "var(--font-space-grotesk)" }}>
          <Logo size={16} />
          unblur
        </div>
      </div>
      <div style={{ maxWidth: 420, margin: "0 auto" }}>
        <div className={styles.progress} aria-label={`Step ${step} of ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }, (_, i) => (
            <span key={i} className={styles.progressStep} data-done={i < step} />
          ))}
        </div>

        {step === 1 && (
          <form onSubmit={handleNameNext}>
            <h1 className={styles.stepTitle}>Welcome to Unblur 👋</h1>
            <p className={styles.stepHint}>What should people call you?</p>
            <Input
              id="name"
              label="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Asha"
              autoFocus
            />
            <div className={styles.actions}>
              <Button type="submit" status={savingName ? "loading" : "idle"} loadingLabel="Saving…">
                Continue
              </Button>
              <button type="button" className={styles.skip} onClick={() => setStep(2)}>
                Skip for now
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div>
            <h1 className={styles.stepTitle}>A little about you</h1>
            <p className={styles.stepHint}>We&apos;ll set Unblur up to suit you. You can change the look any time.</p>
            <AboutYouPicker />
            <div className={styles.actions}>
              <Button type="button" onClick={() => setStep(3)}>
                Continue
              </Button>
              <button type="button" className={styles.skip} onClick={() => setStep(3)}>
                Skip for now
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h1 className={styles.stepTitle}>Add a photo</h1>
            <p className={styles.stepHint}>Optional — it helps people recognize you in sessions.</p>
            <div className={styles.avatarWrap}>
              <Avatar
                photoUrl={me.data?.photoUrl ?? null}
                name={me.data?.name ?? name}
                uploading={uploadPhoto.isPending}
                onFileSelected={handlePhotoSelected}
                onInvalidFile={(message) => showToast(message, "error")}
              />
            </div>
            <div className={styles.actions}>
              <Button type="button" onClick={() => setStep(4)}>
                Continue
              </Button>
              <button type="button" className={styles.skip} onClick={() => setStep(4)}>
                Skip for now
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h1 className={styles.stepTitle}>What do you know?</h1>
            <p className={styles.stepHint}>
              Add a subject, exam, or skill so the feed can match doubts to you. You can add more later.
            </p>
            <ExpertisePicker />
            <div className={styles.actions}>
              <Button type="button" onClick={finish}>
                Take me in
              </Button>
              <button type="button" className={styles.skip} onClick={finish}>
                Skip for now
              </button>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
