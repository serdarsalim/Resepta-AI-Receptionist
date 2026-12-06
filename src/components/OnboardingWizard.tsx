"use client";

import { useMutation, useQuery, useConvex } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useLanguage } from "@/lib/LanguageProvider";
import { useNumberDocumentUpload } from "./NumberRequestCard";
import { BrandMark } from "./BrandMark";

import { signOutDestination } from "@/lib/hosts";
import { SearchableSelect } from "@/components/SearchableSelect";
import { buttonLabelsFor } from "../../convex/lib/metaTemplate";
import { presetLanguage } from "../../convex/lib/industryPresets";

// First sign-in onboarding: the one-question gate grown into a short wizard.
// Five screens — language, name, industry, business info, phone number — in
// the /book wizard's grammar: the middle SWAPS and scrolls, the bottom bar's action
// button is always in the corner (greyed, never absent) with Back opposite.
// NOT the /book card's fixed height: that rule was written for steps that
// hold similar amounts, and these do not (one input vs eight options), so a
// fixed card left the name step crammed at the top of a void (Serdar,
// 2026-08-21). The card sizes to its step between a floor and the viewport
// cap; centered, so growth expands symmetrically instead of shoving.
//
// The org's NAME is saved LAST, deliberately. The gate condition is
// `org.name === ""`, so the moment a name lands the shell unlocks and this
// wizard unmounts — which makes the final save the natural commit point for
// everything the wizard collected, and an abandoned wizard simply reopens
// next visit (every earlier write — language, preset, knowledge, document —
// is idempotent or additive). Naming the org is also what schedules voice
// agent auto-provisioning (orgs.update), so by then the language and the
// catalog the agent reads at ring time are already in place.

type Step = "name" | "industry" | "info" | "number" | "team";
// The team step is CONDITIONAL and lives between setup and the closing
// promise: it only exists for somebody who already runs a business with other
// people in it, which is a minority of the accounts that see this wizard and
// exactly the accounts that need it. A step that renders "nobody to bring
// along" would be a screen whose only content is that it does not apply.
const STEPS: Step[] = ["name", "industry", "info", "number"];
const STEPS_WITH_TEAM: Step[] = [
  "name",
  "industry",
  "info",
  "team",
  "number",
];

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M3.5 8.5l3 3 6-6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M6 3H4a1 1 0 00-1 1v8a1 1 0 001 1h2M10.5 5.5L13 8l-2.5 2.5M13 8H6.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// An option row with the selected shape the design language demands: a hue
// alone reads as decoration, so the active row carries a check.
function OptionRow({
  selected,
  title,
  hint,
  onClick,
}: {
  selected: boolean;
  title: string;
  hint?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
        selected
          ? "border-[var(--accent)] bg-[var(--accent)]/5"
          : "border-[var(--border)] hover:bg-[var(--muted-bg)]"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        {hint && (
          <span className="mt-0.5 block text-xs text-[var(--muted)]">
            {hint}
          </span>
        )}
      </span>
      <span
        className={`shrink-0 text-[var(--accent)] ${selected ? "" : "invisible"}`}
      >
        <CheckIcon />
      </span>
    </button>
  );
}

export function OnboardingWizard() {
  const { t, language } = useLanguage();
  const { signOut } = useAuthActions();
  const convex = useConvex();
  const update = useMutation(api.orgs.update);
  const applyPreset = useMutation(api.onboarding.applyIndustryPreset);
  const createKnowledge = useMutation(api.knowledge.create);
  const numberRequest = useQuery(api.numberRequests.mine, {});
  // Cancel needs somewhere to land, so it exists only for a second business.
  const workspaces = useQuery(api.users.myWorkspaces, {});
  const discardWorkspace = useMutation(api.users.discardWorkspace);
  const canCancel = (workspaces?.workspaces.length ?? 0) >= 2;
  const {
    uploading,
    error: uploadError,
    upload: uploadDocument,
  } = useNumberDocumentUpload();

  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [industryMissing, setIndustryMissing] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  // A plain string, not IndustryKey: the catalogue is served by a query now
  // (convex/industryPresets), and an operator can coin a vertical the code
  // module has never heard of. The server validates the key on apply.
  const [industry, setIndustry] = useState<string | null>(null);
  const [prefill, setPrefill] = useState(true);
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  // Everyone in the founder's OTHER businesses, minus themselves. Empty for
  // the account founding its first one, which is what drops the step.
  const candidates = useQuery(api.team.shareCandidates, {});
  const shareInto = useMutation(api.team.shareIntoThisBusiness);
  // userId → the role they arrive with. Absent means not coming, and that is
  // the DEFAULT for every row: each grant mails the person and puts a business
  // in their switcher, so a step somebody clicks straight past must not have
  // told three colleagues they now work somewhere.
  const [bringing, setBringing] = useState<Record<string, "owner" | "staff">>({});

  const steps = candidates && candidates.length > 0 ? STEPS_WITH_TEAM : STEPS;
  const stepIndex = steps.indexOf(step);
  const presetLang = presetLanguage(language);
  // The verticals on offer, from the deployment rather than from this bundle.
  // They used to be a static import, which meant a vertical retired or added
  // in /admin reached nobody until the next deploy — and meant a browser
  // holding an old bundle could still offer one that is gone.
  const catalogue = useQuery(api.industryPresets.catalogue, {});

  // No language step (Serdar, 2026-12-06): the business takes the language
  // the visitor arrived in (the sign-in page reads ?lang= or the browser),
  // stamped onto the org at once so it is in place before the name save
  // fires auto-provisioning. It can be changed later in the business
  // settings. AppShell's language sync stands down while the org is unnamed,
  // so the founding default "tr" never overrides it.
  const stampedLanguage = useRef<string | null>(null);
  useEffect(() => {
    if (stampedLanguage.current === language) return;
    stampedLanguage.current = language;
    void update({ language });
  }, [language, update]);

  // Everything the wizard collected, committed with the name save last (see
  // the header comment). Preset and knowledge writes are idempotent enough
  // for a retry after a taken name: the preset skips existing keys, and the
  // knowledge writes only run once thanks to the sent ref.
  const knowledgeSent = useRef(false);
  const finish = async () => {
    setBusy(true);
    setNameError(null);
    try {
      if (industry) {
        await applyPreset({ industry, prefill });
      }
      if (!knowledgeSent.current) {
        const blocks: { title: string; body: string }[] = [];
        if (address.trim())
          blocks.push({ title: t("onboarding.kbAddress"), body: address.trim() });
        if (website.trim())
          blocks.push({ title: t("onboarding.kbWebsite"), body: website.trim() });
        if (about.trim())
          blocks.push({ title: t("onboarding.kbAbout"), body: about.trim() });
        for (const block of blocks) await createKnowledge(block);
        knowledgeSent.current = true;
      }
      await update({ name: name.trim() });
      // AFTER the name, deliberately. The mail each grant sends carries the
      // business name, so granting first would tell three people they had been
      // added to a nameless workspace — and a name that fails validation sends
      // the wizard back to that step, where nothing should have been mailed
      // yet. One mutation, so a founder who picked three colleagues gets three
      // memberships or none.
      const grants = Object.entries(bringing).map(([userId, role]) => ({
        userId: userId as Id<"users">,
        role,
      }));
      if (grants.length > 0) await shareInto({ grants });
      // The shell unlocks by itself: org.name is no longer "", and the gate
      // in AppShell stops rendering this component.
    } catch (err) {
      setBusy(false);
      if (String(err).includes("name-taken")) {
        setNameError(t("onboarding.nameTaken"));
        setStep("name");
      } else {
        setNameError(t("settings.nameRejected"));
        setStep("name");
      }
    }
  };

  const next = async () => {
    if (step === "name") {
      const trimmed = name.trim();
      // Continue stays pressable and SAYS what is missing (Serdar,
      // 2026-12-06): a greyed-out button left people unsure why it was dead.
      if (!trimmed) {
        setNameError(t("onboarding.nameMissing"));
        nameInput.current?.focus();
        return;
      }
      setNameError(null);
      const free = await convex.query(api.onboarding.nameAvailable, {
        name: trimmed,
      });
      if (!free) {
        setNameError(t("onboarding.nameTaken"));
        return;
      }
    }
    if (step === "industry" && industry === null) {
      setIndustryMissing(true);
      return;
    }
    if (step === "number") {
      await finish();
      return;
    }
    setStep(steps[stepIndex + 1]);
  };

  const canContinue = !busy && !uploading;

  return (
    // The card holds ONLY the step (Serdar, 2026-08-21: "welcome, three
    // languages and a sign-out button" on one line was three unrelated
    // things fighting). Product identity and the way out are PAGE chrome —
    // brand top-left, sign out top-right — and the card's heading is the
    // step's own QUESTION, never a greeting with the question demoted to
    // subtext.
    <div className="flex h-[100dvh] flex-col bg-[var(--pane)]">
      <header className="flex shrink-0 items-center justify-between px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark small />
          <span className="font-semibold tracking-tight">Autotakt</span>
        </div>
        <button
          type="button"
          // Same landing as the account menu's. This one matters more, if
          // anything: somebody who signs out mid-wizard has decided against
          // the product, and the page that answers that is the one explaining
          // it, not a sign-in card.
          onClick={() =>
            void signOut().then(() => {
              window.location.href = signOutDestination(window.location.hostname);
            })
          }
          className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-[var(--muted)] transition-colors hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]"
        >
          <SignOutIcon />
          {t("nav.signOut")}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center p-4 pt-0 sm:p-6 sm:pt-0">
        <div className="flex h-[30rem] max-h-full w-full max-w-lg flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm">
          <div className="px-5 pt-5">
            <h2 className="text-lg font-semibold">
              {step === "name" && t("onboarding.nameTitle")}
              {step === "industry" && t("onboarding.industryTitle")}
              {step === "info" && t("onboarding.infoTitle")}
              {step === "team" && t("onboarding.teamTitle")}
              {step === "number" && t("onboarding.numberTitle")}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {step === "name" && t("onboarding.nameHint")}
              {step === "industry" && t("onboarding.industryHint")}
              {step === "info" && t("onboarding.infoHint")}
              {step === "team" && t("onboarding.teamHint")}
              {step === "number" && t("onboarding.numberPromise")}
            </p>
          </div>

          <div className="thin-scroll stable-gutter mt-3.5 min-h-0 flex-1 overflow-y-auto px-5 pb-2 pt-0.5">
          {step === "name" && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void next();
              }}
            >
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(null);
                }}
                ref={nameInput}
                aria-label={t("onboarding.businessName")}
                aria-invalid={nameError ? true : undefined}
                style={nameError ? { outlineColor: "rgb(220 38 38)", borderColor: "rgb(220 38 38)" } : undefined}
                placeholder={t("onboarding.namePlaceholder")}
                autoFocus
                className="w-full"
              />
              {/* Reserved line: an appearing error must not push the card
                  around under the pointer. */}
              <p className="mt-2 min-h-5 text-sm text-red-600 dark:text-red-400">
                {nameError}
              </p>
              {/* The hint says the name appears in customer messages; this
                  shows it, filling in as they type, in the thread's own look. */}
              <div
                aria-hidden
                className="chat-font mt-3 rounded-xl bg-[var(--conversation-paper)] px-4 pb-5 pt-3"
              >
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                  <WhatsAppGlyph />
                  WhatsApp
                </p>
                {/* The real reminder's two quick replies, in its words, drawn
                    the way Nudge's WaBubbleButtons draws them: full-width
                    rows inside the bubble behind hairlines. */}
                <div
                  className="max-w-[85%] rounded-lg rounded-tl-none bg-[var(--card)] px-3 pt-2 pb-2 text-[14.2px] leading-[19px]"
                  style={{ boxShadow: "var(--bubble-shadow)" }}
                >
                  <p>
                    {t("onboarding.namePreviewBefore")}
                    {name.trim() ? (
                      <span className="font-semibold">{name.trim()}</span>
                    ) : (
                      <span className="text-[var(--muted)]">
                        {t("onboarding.namePreviewFallback")}
                      </span>
                    )}
                    {t("onboarding.namePreviewAfter")}
                  </p>
                  <p className="mt-0.5 text-right text-[11px] text-[#667781] dark:text-[#8696a0]">
                    14:02
                  </p>
                  <div className="-mx-3 -mb-2 mt-1.5 border-t border-black/10 dark:border-white/10">
                    {buttonLabelsFor(language).map((label, i) => (
                      <div
                        key={label}
                        className={`flex items-center justify-center gap-1.5 py-2 text-[13px] font-medium text-[#0a7cff] dark:text-[#53bdeb] ${i > 0 ? "border-t border-black/10 dark:border-white/10" : ""}`}
                      >
                        <ReplyArrow />
                        {label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </form>
          )}

          {step === "industry" && (
            <div className="space-y-2">
              {/* A searchable pick list, not a wall of tiles: typing
                  "den" finds Dental faster than reading sixteen buttons. */}
              <div
                className={`rounded-lg ${industryMissing ? "ring-2 ring-red-600 dark:ring-red-400" : ""}`}
              >
              <SearchableSelect
                  value={industry ?? ""}
                  options={(catalogue ?? []).map((preset) => ({
                    value: preset.key,
                    label: preset.name[presetLang],
                  }))}
                  onChange={(next) => {
                    setIndustry(next);
                    setIndustryMissing(false);
                  }}
                  placeholder={
                    catalogue === undefined
                      ? t("common.loading")
                      : t("onboarding.industryPick")
                  }
                  disabled={catalogue === undefined}
                  size="md"
                  menuWidth="trigger"
                  className="w-full"
                />
              </div>
              {/* Reserved line, so the error never moves the options below. */}
              <p className="min-h-5 text-sm text-red-600 dark:text-red-400">
                {industryMissing && t("onboarding.industryMissing")}
              </p>
              {/* Always rendered so picking an industry does not grow the
                  card; moot for "other", which seeds nothing either way. */}
              <div className="space-y-2 pt-1">
                <OptionRow
                  selected={prefill}
                  title={t("onboarding.prefillYes")}
                  hint={t("onboarding.prefillYesHint")}
                  onClick={() => setPrefill(true)}
                />
                <OptionRow
                  selected={!prefill}
                  title={t("onboarding.prefillNo")}
                  hint={t("onboarding.prefillNoHint")}
                  onClick={() => setPrefill(false)}
                />
              </div>
            </div>
          )}

          {step === "info" && (
            <div className="space-y-3">
              <label className="block text-sm">
                {t("onboarding.address")}
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={2}
                  className="mt-1 w-full"
                />
              </label>
              <label className="block text-sm">
                {t("onboarding.website")}
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  inputMode="url"
                  className="mt-1 w-full"
                />
              </label>
              <label className="block text-sm">
                {t("onboarding.about")}
                <textarea
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  rows={4}
                  placeholder={t("onboarding.aboutPlaceholder")}
                  className="mt-1 w-full"
                />
              </label>
            </div>
          )}

          {/* ONE control per person, three values, the same three the Business
              page's sharing card offers — admin, member, or not coming. A tick
              box plus a role picker would be two controls answering one
              question, and the tick box would be the one people miss.

              Each row says which business the name is from: a founder opening
              their fourth shop may not recognise a colleague by name alone,
              and "from Bella" is the fact that makes the row readable. */}
          {step === "team" && (
            <div className="space-y-2">
              {(candidates ?? []).map((person) => {
                const role = bringing[person.userId];
                return (
                  <div
                    key={person.userId}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      role
                        ? "border-[var(--accent)] bg-[var(--accent)]/5"
                        : "border-[var(--border)]"
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {person.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">
                        {person.from}
                      </span>
                    </span>
                    <select
                      value={role ?? "none"}
                      onChange={(e) => {
                        const next = e.target.value;
                        setBringing((current) => {
                          const copy = { ...current };
                          if (next === "owner" || next === "staff") {
                            copy[person.userId] = next;
                          } else {
                            delete copy[person.userId];
                          }
                          return copy;
                        });
                      }}
                      className="w-auto shrink-0"
                    >
                      <option value="none">{t("share.notComing")}</option>
                      <option value="staff">{t("role.staff")}</option>
                      <option value="owner">{t("role.owner")}</option>
                    </select>
                  </div>
                );
              })}
            </div>
          )}

          {step === "number" && (
            <div className="space-y-3">
              <input
                ref={fileInput}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadDocument(file);
                  e.target.value = "";
                }}
              />
              {numberRequest ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
                  {t("onboarding.uploaded", { file: numberRequest.fileName })}
                </div>
              ) : (
                /* Same dropzone as NumberRequestCard, and deliberately the
                   same shape: these two are one upload on two surfaces (they
                   already share useNumberDocumentUpload), so an owner who
                   drags the file here and an owner who drags it on the Voice
                   tab later must not meet two different controls. */
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!uploading) setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (uploading) return;
                    const file = e.dataTransfer.files?.[0];
                    if (file) void uploadDocument(file);
                  }}
                  className={`flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                    dragging
                      ? "border-[var(--accent)] bg-[var(--accent)]/5"
                      : "border-[var(--border)]"
                  }`}
                >
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInput.current?.click()}
                    className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-sm font-medium transition-colors hover:bg-[var(--muted-bg)] disabled:opacity-50"
                  >
                    {uploading ? t("common.loading") : t("onboarding.uploadDoc")}
                  </button>
                  <p className="text-xs text-[var(--muted)]">
                    {t("onboarding.dropHint")}
                  </p>
                </div>
              )}
              {uploadError && (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {uploadError}
                </p>
              )}
              <p className="text-sm text-[var(--muted)]">
                {t("onboarding.uploadLater")}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-[var(--border)] px-5 py-4">
          {/* The first step's back slot holds Cancel instead of an invisible
              button — but only when there is another workspace to land in. A
              workspace stays a DRAFT until the final save names it (see the
              header comment), so cancelling here erases it as if "Add
              business" was never clicked. A first-ever business shows nothing:
              with no workspace to fall back to, the only exits are finishing
              or signing out. */}
          {stepIndex === 0 && canCancel ? (
            <button
              type="button"
              onClick={() => void discardWorkspace({})}
              disabled={busy}
              className="rounded-lg px-3 py-2 text-sm text-[var(--muted-strong)] transition-colors hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]"
            >
              {t("workspace.discard")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(steps[stepIndex - 1])}
              disabled={stepIndex === 0 || busy}
              className={`rounded-lg px-3 py-2 text-sm text-[var(--muted-strong)] transition-colors hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)] ${
                stepIndex === 0 ? "invisible" : ""
              }`}
            >
              {t("onboarding.back")}
            </button>
          )}
          <div className="flex flex-1 items-center justify-center gap-1.5">
            {steps.map((s, i) => (
              <span
                key={s}
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${
                  i === stepIndex
                    ? "bg-[var(--accent)]"
                    : "bg-[var(--border)]"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => void next()}
            disabled={!canContinue}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] disabled:opacity-50"
          >
            {busy
              ? t("onboarding.working")
              : step === "number"
                ? t("onboarding.finish")
                : t("onboarding.continue")}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function WhatsAppGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="#25D366">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function ReplyArrow() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points="9 17 4 12 9 7" />
      <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
    </svg>
  );
}
