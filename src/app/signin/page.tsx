"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useLanguage } from "@/lib/LanguageProvider";
import { LEGAL_UI } from "@/lib/legal";
import { MARKETING_ORIGIN } from "@/lib/hosts";
import { BrandMark } from "@/components/BrandMark";
import type { TranslationKey } from "@/lib/i18n";

// The sign-in page is also the landing page: autotakt.dev's "Start now"
// sends strangers here, and a bare Google button read as some other
// company's tool, so people left. It borrows Nudge's demo landing
// (DemoAboutView): white page, gradient headline, glass feature cards over
// soft colour, the illustrated journey, then the one thing we do for them
// (the phone line and WhatsApp). The headline is the first text; the mark
// sits in the page's top bar, not above it.

const FEATURES = ["phone", "booking", "reminders", "calendar"] as const;
type Feature = (typeof FEATURES)[number];

const FEATURE_TILE: Record<Feature, string> = {
  phone: "from-emerald-400 to-green-600",
  booking: "from-orange-400 to-red-500",
  reminders: "from-violet-400 to-indigo-600",
  calendar: "from-sky-400 to-blue-600",
};

// Nudge's journey sheet: four columns (enquiry, message, call, booked) by
// three people. The bottom row's person carries no industry prop on the
// three crops used here, which keeps the page vertical-agnostic.
const JOURNEY = [
  { key: "call", column: "66.667%" },
  { key: "booked", column: "100%" },
  { key: "remind", column: "33.333%" },
] as const;

const PILL =
  "inline-flex h-12 items-center justify-center gap-2.5 rounded-full px-7 text-base font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2";

export default function SignInPage() {
  const { t, language } = useLanguage();
  const { isAuthenticated } = useConvexAuth();
  const { signIn } = useAuthActions();
  const router = useRouter();
  const walkIn = useQuery(api.demo.walkInEnabled, {});
  const contactEmail = useQuery(api.platformConfig.legalContact, {});
  const contactHref = contactEmail ? `mailto:${contactEmail}` : MARKETING_ORIGIN;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  // Somebody already signed in does not get shown a sign-in page: the
  // anonymous demo sign-in sets a session in place, and the server check on
  // `/` can bounce a signed-in person here on a cookie it could not verify.
  useEffect(() => {
    if (isAuthenticated) router.replace("/");
  }, [isAuthenticated, router]);

  const start = async (provider: "google" | "anonymous") => {
    setBusy(true);
    setError(false);
    try {
      await signIn(provider);
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--card)] text-[var(--foreground)]">
      <header className="mx-auto flex h-16 max-w-[1180px] items-center px-5 sm:px-8">
        <a href={MARKETING_ORIGIN} className="flex items-center gap-2.5 rounded-md">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white dark:ring-1 dark:ring-white/10">
            <BrandMark small />
          </span>
          <span className="text-lg font-semibold tracking-tight">{t("app.name")}</span>
        </a>
      </header>

      <main className="mx-auto max-w-[1180px] px-5 pb-16 sm:px-8">
        <section className="pt-8 text-center sm:pt-14">
          <h1 className="mx-auto max-w-[16ch] text-balance text-[2.5rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
            <span className="hero-accent">{t("signin.title")}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[52ch] text-balance text-lg font-medium leading-relaxed text-[var(--muted-strong)] sm:mt-6 sm:text-[1.3rem] sm:leading-[1.45]">
            {t("signin.subtitle")}
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:mt-10 sm:flex-row">
            <button
              type="button"
              disabled={busy}
              onClick={() => start("google")}
              className={`${PILL} w-full bg-[var(--foreground)] text-[var(--card)] hover:opacity-90 sm:w-auto`}
            >
              <GoogleG />
              {t("auth.continueWithGoogle")}
            </button>
            {walkIn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => start("anonymous")}
                className={`${PILL} w-full ring-1 ring-inset ring-[var(--border)] hover:bg-[var(--muted-bg)] sm:w-auto`}
              >
                {t("auth.tryDemo")}
              </button>
            )}
          </div>
          {/* Reserved line: an error never pushes the page down. */}
          <p className="mt-3 min-h-5 text-sm text-[var(--muted)]">
            {error ? (
              <span className="text-red-600 dark:text-red-400">{t("auth.failed")}</span>
            ) : (
              t("auth.googleHint")
            )}
          </p>
        </section>

        <section aria-label={t("signin.featuresLabel")} className="relative isolate mt-14 sm:mt-20">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-20 -z-10 overflow-hidden">
            <span className="absolute left-[12%] top-[38%] h-40 w-[32%] rounded-full bg-emerald-400/25 blur-3xl dark:bg-emerald-400/15" />
            <span className="absolute left-[38%] top-[48%] h-40 w-[28%] rounded-full bg-violet-400/25 blur-3xl dark:bg-violet-400/15" />
            <span className="absolute right-[12%] top-[38%] h-40 w-[30%] rounded-full bg-sky-400/25 blur-3xl dark:bg-sky-400/15" />
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {FEATURES.map((feature) => (
              <li
                key={feature}
                className="min-w-0 rounded-3xl bg-white/60 p-6 ring-1 ring-inset ring-black/[0.06] backdrop-blur-xl dark:bg-white/[0.04] dark:ring-white/10"
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-[14px] bg-linear-to-b text-white ring-1 ring-inset ring-white/25 ${FEATURE_TILE[feature]}`}
                >
                  <FeatureIcon feature={feature} />
                </span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">
                  {t(`signin.${feature}Title` as TranslationKey)}
                </h3>
                <p className="mt-1 text-pretty text-base leading-6">
                  {t(`signin.${feature}Body` as TranslationKey)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="signin-journey" className="mt-20 sm:mt-24">
          <h2 id="signin-journey" className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("signin.journeyTitle")}
          </h2>
          <ol className="mx-auto mt-8 grid max-w-4xl gap-6 sm:grid-cols-3 sm:gap-8">
            {JOURNEY.map(({ key, column }) => (
              <li
                key={key}
                className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4 text-left sm:flex sm:flex-col sm:items-center sm:text-center"
              >
                <div
                  aria-hidden
                  className="h-[88px] w-[88px] shrink-0 sm:h-[168px] sm:w-[168px]"
                  style={{
                    background: `url('/images/journey.webp') ${column} 100% / 400% 300% no-repeat`,
                  }}
                />
                <div>
                  <h3 className="text-base font-semibold">{t(`signin.${key}Title` as TranslationKey)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed">{t(`signin.${key}Body` as TranslationKey)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto mt-20 flex max-w-4xl flex-col gap-5 rounded-3xl bg-[var(--pane)] p-6 sm:mt-24 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[var(--card)] text-[var(--foreground)] ring-1 ring-inset ring-black/[0.06] dark:ring-white/10">
              <PhoneIcon />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{t("signin.lineTitle")}</h2>
              <p className="mt-1 max-w-[60ch] text-pretty text-[15px] leading-relaxed text-[var(--muted-strong)]">
                {t("signin.lineBody")}
              </p>
            </div>
          </div>
          <a
            href={contactHref}
            className={`${PILL} h-11 shrink-0 bg-[var(--card)] px-6 text-[15px] ring-1 ring-inset ring-[var(--border)] hover:bg-[var(--muted-bg)]`}
          >
            {t("signin.contact")}
          </a>
        </section>

        <footer className="mx-auto mt-16 flex max-w-4xl flex-wrap items-center justify-between gap-4 text-sm">
          <FooterLink href={MARKETING_ORIGIN}>{t("app.name")}</FooterLink>
          <nav className="flex gap-5 text-[var(--muted)]">
            <FooterLink href="/privacy">{LEGAL_UI[language].privacy}</FooterLink>
            <FooterLink href="/terms">{LEGAL_UI[language].terms}</FooterLink>
          </nav>
        </footer>
      </main>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  const className = "transition-colors hover:text-[var(--foreground)] hover:underline";
  return href.startsWith("/") ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={`font-semibold ${className}`}>
      {children}
    </a>
  );
}

function FeatureIcon({ feature }: { feature: Feature }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {feature === "phone" ? (
        <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
      ) : feature === "booking" ? (
        <>
          <path d="M8 2v4M16 2v4" />
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M3 10h18M9 16l2 2 4-4" />
        </>
      ) : feature === "reminders" ? (
        <>
          <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
          <path d="M8 12h.01M12 12h.01M16 12h.01" />
        </>
      ) : (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      )}
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}

function GoogleG() {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
      <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
    </span>
  );
}
