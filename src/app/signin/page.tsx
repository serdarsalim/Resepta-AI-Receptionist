"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useLanguage } from "@/lib/LanguageProvider";
import { MARKETING_ORIGIN } from "@/lib/hosts";
import { BrandMark } from "@/components/BrandMark";
import { SignInCard } from "@/components/SignInCard";

// Where sign-in happens, and the first screen a stranger sees after
// autotakt.dev's "Start now". So it says what the product is and what they
// can do on their own before Google asks for consent; a bare sign-in box read
// as some other company's tool and people left.
//
// Phone: headline, then the card, then the list. Desktop: the pitch on the
// left, the card on the right. The headline is the first text either way.
//
// No language picker here. LanguageProvider already resolves the language
// from localStorage, then navigator.language.
const STEPS = ["signin.step1", "signin.step2", "signin.step3", "signin.step4"] as const;

export default function SignInPage() {
  const { t } = useLanguage();
  const { isAuthenticated } = useConvexAuth();
  const router = useRouter();
  const contactEmail = useQuery(api.platformConfig.legalContact, {});
  const contactHref = contactEmail ? `mailto:${contactEmail}` : MARKETING_ORIGIN;

  // Somebody already signed in does not get shown a sign-in card: the
  // anonymous demo sign-in sets a session in place, and the server check on
  // `/` can bounce a signed-in person here on a cookie it could not verify.
  useEffect(() => {
    if (isAuthenticated) router.replace("/");
  }, [isAuthenticated, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--pane)] px-5 py-10 sm:p-8">
      <div className="grid w-full max-w-4xl gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-x-14 lg:gap-y-6">
        <header className="lg:col-start-1 lg:row-start-1 lg:self-end">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight sm:text-[2rem]">
            {t("signin.title")}
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--muted)]">
            {t("signin.subtitle")}
          </p>
        </header>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-center gap-2.5">
              <BrandMark />
              <span className="wordmark text-xl">{t("app.name")}</span>
            </div>
            <SignInCard />
          </div>
        </div>

        <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
          <ul className="space-y-2.5">
            {STEPS.map((key) => (
              <li key={key} className="flex gap-3 text-sm leading-relaxed">
                <CheckIcon />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
            <PhoneIcon />
            <div className="text-sm leading-relaxed">
              <p className="font-medium">{t("signin.lineTitle")}</p>
              <p className="mt-0.5 text-[var(--muted)]">{t("signin.lineBody")}</p>
              <a
                href={contactHref}
                className="mt-1.5 inline-block font-medium text-[var(--link)] hover:underline"
              >
                {t("signin.contact")}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="10" cy="10" r="8" opacity=".25" />
      <path d="m6.5 10.2 2.3 2.3 4.7-4.8" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--muted)]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}
