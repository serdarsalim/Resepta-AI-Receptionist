import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, Nunito, Roboto } from "next/font/google";
import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import { ConvexClientProvider } from "./ConvexClientProvider";
import { LanguageProvider } from "@/lib/LanguageProvider";
import { ToastProvider } from "@/lib/ToastProvider";
import { NO_FOUC_SCRIPT } from "@/lib/theme";
import { DEFAULT_TITLE } from "@/lib/brand";
import { APEX_ORIGIN } from "@/lib/hosts";
import { languageFromAcceptLanguage } from "@/lib/requestLanguage";
import "./globals.css";
// Country flags are flag-icons CSS sprites, never Unicode flag emoji: Windows
// Chrome has no flag glyphs and renders those as the bare letters "TR".
import "flag-icons/css/flag-icons.min.css";

// The app's face (P31, Nudge d55ab896): Inter, on every page, the public
// booking, manage, help and legal pages included. It replaced Geist, which
// loaded the latin subset only, so ş, ğ, ı and İ fell back to another font in
// the middle of a Turkish word; Inter carries latin-ext. Two faces, each with
// a job, and never a third: this one, and Roboto below for the conversations.
const appSans = Inter({
  variable: "--font-app-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

// The COMMS face: Roboto, as WhatsApp Web ships it (Nudge measured it). Worn
// through .chat-font in globals.css by the Inbox list and its pills, the whole
// conversation pane on every channel tab, and the docked email window, so a
// person reads and writes every message in one face. Not preloaded: most
// pages never open a conversation.
const chatSans = Roboto({
  variable: "--font-chat",
  subsets: ["latin", "latin-ext"],
  weight: "variable",
  display: "swap",
  preload: false,
});

// The wordmark's face, and ONLY the wordmark's. resepta.xyz sets Nunito on
// <html> and runs the entire marketing site in it; here it is scoped to the
// six letters of the signature, because the product's reading face is Inter
// and swapping every table, form and message thread to a rounded display sans
// is a different decision from making the brand mark match its own website.
//
// One weight, 800, which is what the marketing lockup wears
// (`text-xl font-extrabold tracking-tight`). Naming the weight rather than
// omitting it ships the static cut instead of the whole variable range, so the
// signature costs one small file rather than an axis nothing here animates.
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["800"],
});

// Next's default viewport is width=device-width,initial-scale=1 and nothing
// else, which is fine until you ask for a safe-area inset: env(safe-area-inset-*)
// reads 0 on iOS unless the page opts into drawing under the notch and the home
// indicator. The app's bottom tab bar is pinned to the foot of a 100dvh column,
// so without viewport-fit=cover its labels sit under the indicator on every
// iPhone since the X.
export const viewport: Viewport = {
  viewportFit: "cover",
};

export const metadata: Metadata = {
  // The signed-in app replaces this with the workspace's own name; see
  // lib/brand.ts. This is what everyone else reads.
  title: DEFAULT_TITLE,
  description:
    "Autotakt answers calls and WhatsApp, books appointments, sells your products and answers questions, day and night.",
  applicationName: "Autotakt",
  category: "business",
  metadataBase: new URL(APEX_ORIGIN),
  // Relative, so metadataBase stays the single place the origin is written.
  //
  // Inherited by every route that does not set its own `alternates`, which is
  // the behaviour /privacy, /terms, /help and /demo each override with theirs.
  // The three "use client" public pages cannot override anything, so they get
  // a server layout carrying UNLISTED from src/lib/seo.ts instead.
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Autotakt",
    title: DEFAULT_TITLE,
    description:
      "An AI assistant that answers calls and WhatsApp, books appointments and answers questions, day and night.",
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description:
      "Answers calls and WhatsApp, books appointments, day and night.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Rendered in the request's language, so a page read without running it
  // (Google's OAuth review of /privacy and the sign-in page) is in a language
  // the reader asked for. The auth provider already makes every page
  // per-request, so reading the header costs nothing. LanguageProvider starts
  // from the same value, so hydration matches, then applies a stored choice.
  const language = languageFromAcceptLanguage(
    (await headers()).get("accept-language"),
  );
  return (
    <ConvexAuthNextjsServerProvider>
      <html
        lang={language}
        suppressHydrationWarning
        className={`${appSans.variable} ${nunito.variable} ${chatSans.variable} h-full`}
      >
        {/* No `antialiased` (Serdar, 2026-11-01). On macOS it switches text to
            grayscale smoothing, which draws every glyph thinner and lighter:
            the sidebar read washed out beside Nudge's with the same face,
            classes and colours. Nudge never set it; the platform default is
            the darker, heavier rendering he wants. */}
        <body className="min-h-full">
          {/* Correct .dark class before hydration — no theme flash. */}
          <script dangerouslySetInnerHTML={{ __html: NO_FOUC_SCRIPT }} />
          <ConvexClientProvider>
            {/* Inside LanguageProvider: every toast is a translated string. */}
            <LanguageProvider initialLanguage={language}>
              <ToastProvider>{children}</ToastProvider>
            </LanguageProvider>
          </ConvexClientProvider>
        </body>
      </html>
    </ConvexAuthNextjsServerProvider>
  );
}
