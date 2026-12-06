"use client";

import { usePaginatedQuery } from "convex/react";
import { Fragment, useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useLanguage } from "@/lib/LanguageProvider";
import { formatDateTime } from "@/lib/datetime";
import { resolveSiteUrl } from "@/lib/siteUrl";
import { useQuery } from "convex/react";
import { CallDetail, CallOutcomePill } from "./CallDetail";
import { AGENT_TAB_PARAM, VoiceAgentPage } from "./VoiceAgentPage";
import { REVIEW_PARAM } from "./AgentNotes";
import { VoiceCard } from "./VoiceCard";
import { ChatSimulator } from "./ChatSimulator";
import { NumberRequestCard } from "./NumberRequestCard";
import { TabLabel, tabClass } from "./TabLabel";

// The voice agent's own sidebar destination. Two sections: the agents and the
// calls themselves, including recording, transcript and summary. The provider
// stays an implementation detail; hearing yesterday's call never means opening
// another product.

// KNOWLEDGE LEFT THIS STRIP on 2026-08-22, for the sidebar tab of its own
// name. It sat here on the argument that prose the agent recites belongs
// beside the agent that reads it, and that argument expired the moment the
// agent stopped being the only reader: chatAgentTemplate reads knowledge, the
// voice agent gets it at ring time ({{knowledge}} in beforeCallContext,
// 2026-08-21), and WhatsApp and email are queued behind them. Filing a shared
// body under one of its consumers makes the other three go looking for it.
//
// CONTACT FIELDS LEFT THIS STRIP on 2026-08-25, for a tab on Customers.
// They joined it on 2026-08-12 after three wrong homes and stayed when
// knowledge left, on the argument that what remained here read as one job:
// the agent, its calls, and the vocabulary it works in. That argument was
// about cohesion for whoever is building the agent, and it lost to
// findability for whoever owns the salon (Serdar: the app is for people who
// are not technically versatile, and nobody opens Voice to decide what they
// record about a customer). The same note already conceded the half that
// settles it — a field is a Customers column, and its sibling is the customer
// record, not the price list.
//
// The Locked / Can edit column went with it. The agent reads these fields and
// should say so wherever they live; what it must not do is look like it owns
// them, which is what a tab on its own strip said.
//
// Service keys did not follow it either, and then stopped existing: the card
// was deleted the same day (Serdar: "totally stupid"). BusinessView's
// SERVICE_ROW_GRID comment carries the reasoning.
type VoiceSection = "agents" | "calls" | "whatsapp";

function fmtDuration(sec: number | null): string {
  if (sec === null) return "";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function CallHistory() {
  const { t, language } = useLanguage();
  const { results, status, loadMore } = usePaginatedQuery(
    api.calls.list,
    {},
    { initialNumItems: 25 },
  );
  const [open, setOpen] = useState<string | null>(null);

  type CallRow = {
    _id: string;
    startedAt: number;
    direction: "inbound" | "outbound";
    fromNumber: string | null;
    durationSec: number | null;
    outcome: string | null;
    summary: string | null;
    transcript: string | null;
    recordingUrl: string | null;
    collected: Record<string, unknown> | null;
    disconnectionReason: string | null;
    billedMicroUsd: number | null;
    customerName: string | null;
  };
  const calls = results as CallRow[];

  if (status !== "LoadingFirstPage" && calls.length === 0) {
    return <p className="text-sm text-[var(--muted)]">{t("settings.voiceNoCalls")}</p>;
  }

  return (
    <div className="space-y-2">
      {/* The table frames itself; a card around it was a border around a
          border. */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)]">
          <table className="min-w-full text-sm">
            <thead className="text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">{t("calls.caller")}</th>
                <th className="px-3 py-2 font-medium">{t("calls.when")}</th>
                <th className="px-3 py-2 font-medium">{t("calls.duration")}</th>
                <th className="px-3 py-2 font-medium">{t("calls.outcome")}</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((c) => {
                const isOpen = open === c._id;
                return (
                  <Fragment key={c._id}>
                    <tr
                      onClick={() => setOpen(isOpen ? null : c._id)}
                      className="cursor-pointer border-t border-[var(--border)] hover:bg-[var(--muted-bg)]"
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-medium">
                        {/* fromNumber holds the CUSTOMER'S leg either way
                            (schema.ts); the arrow is what says the agent
                            dialled out, without a fifth column. */}
                        {c.direction === "outbound" && (
                          <span aria-hidden className="mr-1 text-xs text-[var(--muted)]">
                            ↗
                          </span>
                        )}
                        {c.customerName || c.fromNumber || t("calls.unknown")}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-[var(--muted-strong)]">
                        {/* The org's format, not the browser's: a Turkish
                            salon was reading "7/26/2026, 8:42:26 PM". */}
                        {formatDateTime(c.startedAt, language)}
                      </td>
                      <td className="px-3 py-2 text-xs text-[var(--muted-strong)]">
                        {fmtDuration(c.durationSec)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <CallOutcomePill outcome={c.outcome} />
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-t border-[var(--border)] bg-[var(--muted-bg)]">
                        <td colSpan={4} className="px-3 pb-4 pt-2">
                          <CallDetail call={c} contactName={c.customerName} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
      </div>

      {status === "CanLoadMore" && (
        <button
          type="button"
          onClick={() => loadMore(25)}
          className="rounded-lg px-3 py-1.5 text-sm text-[var(--muted)] hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]"
        >
          {t("calls.loadMore")}
        </button>
      )}
      {(status === "LoadingFirstPage" || status === "LoadingMore") && (
        <p className="animate-pulse text-sm text-[var(--muted)]">{t("common.loading")}</p>
      )}
    </div>
  );
}

export function VoiceView() {
  const { t } = useLanguage();
  const [section, setSection] = useState<VoiceSection>("agents");
  // The open agent lives in the URL, the same way the tab does: a page you can
  // link a colleague to, and a refresh that comes back to the prompt you were
  // editing rather than the list. Read after mount — initialising state from
  // window during render is a hydration mismatch.
  const [agentId, setAgentId] = useState<string | null>(null);
  const me = useQuery(api.orgs.current, {});
  const site = resolveSiteUrl();
  const isOwner = me ? me.me.role !== "staff" : false;

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("agent");
    if (wanted) setAgentId(wanted);
  }, []);

  // replaceState, not push: opening an agent from the list is a drill-in, and
  // filling the back stack with every agent glanced at makes Back stop meaning
  // "the page before this one". The title bar's breadcrumb is the way out.
  const openAgent = (next: string | null) => {
    setAgentId(next);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("agent", next);
    else url.searchParams.delete("agent");
    // The agent page's tab, and a review open on it, belong to the agent
    // that was open, not the next.
    url.searchParams.delete(AGENT_TAB_PARAM);
    url.searchParams.delete(REVIEW_PARAM);
    window.history.replaceState(null, "", url);
  };

  if (agentId) {
    return <VoiceAgentPage agentId={agentId} onBack={() => openAgent(null)} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 page-stack">
      {/* Underline tabs, ported from Vercel and measured off it rather than
          eyeballed. The strip this replaced put a filled accent pill next to
          plain grey text, which is two different KINDS of control in one row:
          the selected item read as a button and the rest read as labels.

          Active is DARKER PLUS AN UNDERLINE, never bolder. Vercel keeps weight
          at 400 across both states and so do we, because a weight change
          reflows the strip every time you switch tabs and "nothing shifts" is
          a standing rule. Idle is --muted-strong (#4d4d4d), which is what
          Vercel uses here too; hover lifts it to --foreground.

          The hairline belongs to the STRIP and each tab overlaps it with
          -mb-px, so the active underline replaces that segment of the rule
          instead of sitting under it. */}
      <div className="flex flex-wrap items-center gap-5 border-b border-[var(--border)]">
        {(
          [
            { id: "agents" as const, label: t("voice.agents") },
            { id: "calls" as const, label: t("settings.voiceCalls") },
            ...(isOwner ? [{ id: "whatsapp" as const, label: t("chatSim.tab") }] : []),
          ] as { id: VoiceSection; label: string }[]
        ).map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setSection(entry.id)}
            aria-current={section === entry.id ? "page" : undefined}
            className={tabClass(section === entry.id)}
          >
            <TabLabel text={entry.label} />
          </button>
        ))}
      </div>

      {section === "agents" && (
        // ONE card running to the pane's foot (Serdar, 2026-12-06): the
        // toolbar and Add agent inside it, the agents, then the phone number.
        <div className="fill-card rounded-lg bg-[var(--card)] p-3 shadow-[var(--card-shadow)] sm:p-4">
          <VoiceCard isOwner={isOwner} site={site} onOpenAgent={openAgent} />
          {/* The wizard's 24-hour number promise, followed through: where
              the registration document and the request stand. Owner-only —
              the query resolves null for staff and the card handles it. */}
          {isOwner && <NumberRequestCard embedded />}
        </div>
      )}
      {section === "calls" && <CallHistory />}
      {/* Trying the WhatsApp assistant is its own page after Calls, not a
          pop-up off the agents row (Serdar, 2026-12-06). Owner-only. */}
      {section === "whatsapp" && isOwner && (
        <div className="fill-card flex flex-col overflow-hidden rounded-lg bg-[var(--card)] shadow-[var(--card-shadow)]">
          <ChatSimulator fill />
        </div>
      )}
    </div>
  );
}
