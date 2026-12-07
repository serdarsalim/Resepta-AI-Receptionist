"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useLanguage } from "@/lib/LanguageProvider";
import { LANGUAGES, isLanguage, type Language, type TranslationKey } from "@/lib/i18n";
import { SearchableSelect } from "@/components/SearchableSelect";
import { LEGAL_UI } from "@/lib/legal";
import { MARKETING_ORIGIN } from "@/lib/hosts";
import { BrandMark } from "@/components/BrandMark";

// The sign-in page is also the landing page: autotakt.dev's "Start now"
// sends strangers here, and a bare Google button read as some other
// company's tool, so people left. In Nudge's landing style (DemoAboutView),
// and it fits one desktop screen: headline, the Google button, three steps,
// one line on what we do for them, a footer. Nothing below the fold.

// Nudge's journey sheet: four columns (enquiry, message, call, booked) by
// three people. The bottom row's person carries no industry prop on the
// three crops used here, which keeps the page vertical-agnostic.
const STEPS = [
  { key: "call", column: "66.667%" },
  { key: "booked", column: "100%" },
  { key: "remind", column: "33.333%" },
] as const;

// English first, German, then Turkish: the order of autotakt.dev's own
// visitors. Each name in its own language.
const FEATURES = [1, 2, 3, 4] as const;

const FOOTER_LANGUAGES = (["en", "de", "tr"] as const).map((code) => ({
  value: code,
  label: LANGUAGES.find((l) => l.code === code)!.label,
}));

// The company site's contact page, in the page's language.
const CONTACT_PAGE: Record<Language, string> = {
  en: `${MARKETING_ORIGIN}/en/contact`,
  de: `${MARKETING_ORIGIN}/de/kontakt`,
  tr: `${MARKETING_ORIGIN}/tr/iletisim`,
};

const PILL =
  "inline-flex h-12 items-center justify-center gap-2.5 rounded-full px-7 text-base font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2";

// The visitor's language from where they came: an explicit `?lang=xx` on
// the Start now link wins, then the language path of the autotakt.dev page
// they clicked from (autotakt.dev/en/…). Neither: the stored or browser
// language LanguageProvider already chose.
function arrivalLanguage(): Language | null {
  const param = new URLSearchParams(window.location.search).get("lang");
  if (isLanguage(param)) return param;
  try {
    const from = new URL(document.referrer);
    if (from.hostname === "autotakt.dev" || from.hostname.endsWith(".autotakt.dev")) {
      const segment = from.pathname.split("/")[1];
      if (isLanguage(segment)) return segment;
    }
  } catch {
    // No referrer, or not a URL: keep the language already chosen.
  }
  return null;
}

export default function SignInPage() {
  const { t, language, setLanguage } = useLanguage();
  const { isAuthenticated } = useConvexAuth();
  const { signIn } = useAuthActions();
  const router = useRouter();
  const walkIn = useQuery(api.demo.walkInEnabled, {});
  const contactHref = CONTACT_PAGE[language];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const arrived = arrivalLanguage();
    if (arrived) setLanguage(arrived);
  }, [setLanguage]);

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
    <div className="flex min-h-dvh flex-col bg-[var(--card)] text-[var(--foreground)]">
      <header className="mx-auto flex h-14 w-full max-w-[1080px] shrink-0 items-center px-5 sm:px-8">
        <a href={MARKETING_ORIGIN} className="flex items-center gap-2.5 rounded-md">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white dark:ring-1 dark:ring-white/10">
            <BrandMark small />
          </span>
          <span className="text-lg font-semibold tracking-tight">{t("app.name")}</span>
        </a>
        {/* Same Google sign-in as Sign up: an existing account opens, a new
            one is created. Two doors only because people look for both. */}
        <button
          type="button"
          disabled={busy}
          onClick={() => start("google")}
          className="ml-auto inline-flex h-9 items-center rounded-full px-4 text-[15px] font-semibold ring-1 ring-inset ring-[var(--border)] transition-colors hover:bg-[var(--muted-bg)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          {t("signin.logIn")}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col justify-center px-5 py-6 sm:px-8">
        <section className="text-center">
          <h1 className="mx-auto max-w-[24ch] text-balance text-[2.5rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            <span className="hero-accent">{t("signin.title")}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-[52ch] text-balance text-lg font-medium leading-relaxed text-[var(--muted-strong)] sm:mt-5 sm:text-xl">
            {t("signin.subtitle")}
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              disabled={busy}
              onClick={() => start("google")}
              className={`${PILL} w-full bg-[var(--foreground)] text-[var(--card)] hover:opacity-90 sm:w-auto`}
            >
              <GoogleG />
              {t("signin.signUp")}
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
          {/* Reserved line for a sign-in error, so it never pushes the page down. */}
          <p className="mt-3 min-h-5 text-sm text-red-600 dark:text-red-400">
            {error && t("auth.failed")}
          </p>
        </section>

        <section className="relative isolate mt-10 sm:mt-12">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-16 -z-10 overflow-hidden">
            <span className="absolute left-[8%] top-[30%] h-36 w-[32%] rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-400/10" />
            <span className="absolute left-[36%] top-[42%] h-36 w-[28%] rounded-full bg-violet-400/20 blur-3xl dark:bg-violet-400/10" />
            <span className="absolute right-[8%] top-[30%] h-36 w-[30%] rounded-full bg-sky-400/20 blur-3xl dark:bg-sky-400/10" />
          </div>
          <ol className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {STEPS.map(({ key, column }) => (
              <li
                key={key}
                className="flex min-w-0 items-center gap-4 rounded-3xl bg-white/60 p-4 ring-1 ring-inset ring-black/[0.06] backdrop-blur-xl sm:flex-col sm:p-5 sm:text-center dark:bg-white/[0.04] dark:ring-white/10"
              >
                <div
                  aria-hidden
                  className="h-20 w-20 shrink-0 sm:h-28 sm:w-28"
                  style={{ background: `url('/images/journey.webp') ${column} 100% / 400% 300% no-repeat` }}
                />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight">{t(`signin.${key}Title` as TranslationKey)}</h2>
                  <p className="mt-1 text-pretty text-sm leading-relaxed">{t(`signin.${key}Body` as TranslationKey)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <p className="mx-auto mt-8 max-w-[64ch] text-balance text-center text-[15px] leading-relaxed text-[var(--muted-strong)]">
          {t("signin.lineNote")}{" "}
          <a href={contactHref} className="font-semibold text-[var(--foreground)] underline-offset-4 hover:underline">
            {t("signin.contact")}
          </a>
        </p>

        {/* What the product is and what Google sign-in hands us, readable
            before anyone signs in: this page is get.autotakt.dev's front
            door, and Google's OAuth review rejects a home page that is only
            a login (2026-12-07). */}
        <section className="mx-auto mt-14 w-full max-w-[880px]">
          <h2 className="text-center text-2xl font-semibold tracking-tight">{t("signin.featuresTitle")}</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {FEATURES.map((n) => (
              <li key={n}>
                <h3 className="text-base font-semibold">{t(`signin.feature${n}Title` as TranslationKey)}</h3>
                <p className="mt-1 text-pretty text-[15px] leading-relaxed text-[var(--muted-strong)]">
                  {t(`signin.feature${n}Body` as TranslationKey)}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-10 rounded-2xl bg-[var(--muted-bg)] p-5">
            <h2 className="text-base font-semibold">{t("signin.googleTitle")}</h2>
            <p className="mt-1 text-pretty text-[15px] leading-relaxed text-[var(--muted-strong)]">
              {t("signin.googleBody")}{" "}
              <Link href="/privacy" className="font-semibold text-[var(--foreground)] underline-offset-4 hover:underline">
                {t("signin.googleLink")}
              </Link>
            </p>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[1080px] shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-5 text-sm sm:px-8">
        <SearchableSelect
          plain
          searchable={false}
          value={language}
          options={FOOTER_LANGUAGES}
          onChange={(next) => isLanguage(next) && setLanguage(next)}
          placeholder={t("signin.language")}
          menuWidth={160}
        />
        <nav className="flex gap-5 text-[var(--muted)]">
          <FooterLink href="/privacy">{LEGAL_UI[language].privacy}</FooterLink>
          <FooterLink href="/terms">{LEGAL_UI[language].terms}</FooterLink>
        </nav>
      </footer>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="transition-colors hover:text-[var(--foreground)] hover:underline">
      {children}
    </Link>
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
