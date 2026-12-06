"use client";

import { useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useLanguage } from "@/lib/LanguageProvider";
import type { TranslationKey } from "@/lib/i18n";
import { formatDateTimeWithWeekday } from "@/lib/datetime";
import { buttonClass } from "./Control";
import { InfoTip } from "./InfoTip";
import { CustomerPickField, type PickedCustomer } from "./CustomerPickField";

// The owner's test chat with the WhatsApp assistant (P9b of the Nudge port,
// after Nudge's ChatAgentTesting). They write as one of their customers; each
// line goes to chatAgent.simulateTurn with the conversation so far, and the
// assistant's answer comes back with what it WOULD have changed. Nothing is
// sent and nothing changes, and the conversation lives only here: closing the
// sheet forgets it.
//
// Picking a customer is optional (Serdar, 2026-12-06): with nobody picked the
// owner writes as a NEW customer, so a business with an empty list can still
// try it. A picked customer brings their card, bookings and language.

type Turn = FunctionReturnType<typeof api.chatAgent.simulateTurn>;
type Line =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; changes: Turn["changes"]; timezone: string };

const ERRORS: Record<string, TranslationKey> = {
  "demo-org": "chatSim.errorDemo",
  "llm-not-configured": "chatSim.errorNoModel",
  "model-unpriced": "chatSim.errorNoModel",
  "budget-exhausted": "chatSim.errorBudget",
  "org-suspended": "chatSim.errorSuspended",
  "platform-kill-switch": "chatSim.errorSuspended",
  "chat-agent-not-selected": "chatSim.errorNotSelected",
};

export function ChatSimulator({
  onBusyChange,
  onClose,
  fill = false,
}: {
  onBusyChange?: (busy: boolean) => void;
  // A sheet holding a conversation will not close on Escape (it is typed
  // work), so the way out lives here.
  onClose?: () => void;
  // As a page (the Agent page's own tab, Serdar 2026-12-06): the
  // conversation takes the card's height, and there is nothing to close.
  fill?: boolean;
}) {
  const { t, language } = useLanguage();
  const simulate = useAction(api.chatAgent.simulateTurn);
  const [customer, setCustomer] = useState<PickedCustomer | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => onBusyChange?.(busy || lines.length > 0), [busy, lines.length, onBusyChange]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [lines.length, busy]);

  const send = () => {
    const said = text.trim();
    if (!said || busy) return;
    const next: Line[] = [...lines, { role: "user", text: said }];
    setLines(next);
    setText("");
    setError(null);
    setBusy(true);
    void simulate({
      customerId: customer?.id,
      history: next.map((line) => ({ role: line.role, text: line.text })),
    })
      .then((turn) => {
        if (turn.reply) {
          setLines((current) => [
            ...current,
            {
              role: "assistant",
              text: turn.reply ?? "",
              changes: turn.changes,
              timezone: turn.timezone,
            },
          ]);
        } else {
          setError(t(ERRORS[turn.error ?? ""] ?? "chatSim.errorGeneric"));
        }
      })
      .catch(() => setError(t("chatSim.errorGeneric")))
      .finally(() => setBusy(false));
  };

  const changeText = (change: Turn["changes"][number], timezone: string) => {
    const when = (ms: number) => formatDateTimeWithWeekday(ms, language, timezone);
    const services = (list?: string[]) => (list?.length ? ` · ${list.join(", ")}` : "");
    switch (change.kind) {
      case "book":
        return (
          (change.asap ? t("chatSim.bookAsap") : t("chatSim.book", { when: when(change.at) })) +
          services(change.services)
        );
      case "move":
        return (
          t("chatSim.move", { from: when(change.from), to: when(change.to) }) +
          services(change.services)
        );
      case "cancel":
        return t("chatSim.cancel", { when: when(change.at) }) + services(change.services);
      case "save":
        return t("chatSim.save", { fields: change.labels.join(", ") });
    }
  };

  // Drawn as WhatsApp draws a chat (Serdar, 2026-12-06, Nudge's
  // ChatAgentTesting): the thread on the chat wallpaper, the assistant's
  // replies right and green as the business's own, the customer left and
  // white, and the Inbox's composer pill with its round green send.
  return (
    <div
      className={`chat-font flex min-h-0 flex-col overflow-hidden ${
        fill ? "flex-1" : "h-[32rem] rounded-lg"
      }`}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--table-divider)] px-3 py-2 sm:px-4">
        <span className="text-xs font-medium text-[var(--muted-strong)]">{t("chatSim.chatAs")}</span>
        <div className="w-64 min-w-0 max-w-full">
          <CustomerPickField
            value={customer}
            onChange={(next) => {
              // Another person is another conversation.
              setCustomer(next);
              setLines([]);
              setError(null);
            }}
            disabled={busy}
            placeholder={t("chatSim.newCustomer")}
            clearLabel={t("chatSim.reset")}
          />
        </div>
        <InfoTip text={t("chatSim.hint")} />
        <span className="min-w-0 flex-1" />
        {lines.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setLines([]);
              setError(null);
            }}
            className={buttonClass("quiet", "sm")}
          >
            {t("chatSim.reset")}
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} className={buttonClass("quiet", "sm")}>
            {t("common.close")}
          </button>
        )}
      </div>

      <div className="chat-wallpaper flex min-h-0 flex-1 flex-col">
        <div className="thin-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-3 sm:px-6">
          {lines.length === 0 && (
            <p className="mx-auto mt-10 max-w-xs rounded-lg bg-[var(--chat-field)] px-3 py-2 text-center text-xs text-[var(--chat-stamp)] shadow-sm">
              {customer ? t("chatSim.hint") : t("chatSim.pickFirst")}
            </p>
          )}
          {lines.map((line, index) => {
            const ours = line.role === "assistant";
            // A new speaker opens a run: more air above it, and its first
            // bubble loses the corner the tail would sit on.
            const runStart = index === 0 || lines[index - 1].role !== line.role;
            return (
              <div
                key={index}
                className={`flex flex-col ${ours ? "items-end" : "items-start"} ${
                  runStart && index > 0 ? "pt-2" : ""
                }`}
              >
                <p
                  className={`max-w-[65%] whitespace-pre-wrap break-words rounded-lg px-2.5 py-1.5 text-sm text-[var(--chat-ink)] shadow-sm ${
                    ours
                      ? `bg-[var(--chat-out)] ${runStart ? "rounded-tr-none" : ""}`
                      : `bg-[var(--chat-in)] ${runStart ? "rounded-tl-none" : ""}`
                  }`}
                >
                  {line.text}
                </p>
                {/* What the reply would have done, beside its words. */}
                {line.role === "assistant" &&
                  line.changes.map((change, changeIndex) => (
                    <p
                      key={changeIndex}
                      className="mt-1 inline-flex max-w-[65%] items-center rounded-full bg-[var(--chat-field)] px-2.5 py-1 text-xs text-[var(--chat-stamp)] shadow-sm"
                    >
                      {changeText(change, line.timezone)}
                    </p>
                  ))}
              </div>
            );
          })}
          {busy && (
            <div className="flex justify-end pt-2">
              <p className="rounded-lg rounded-tr-none bg-[var(--chat-out)] px-2.5 py-1.5 text-sm text-[var(--chat-stamp)] shadow-sm">
                {t("chatSim.thinking")}
              </p>
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="mx-auto mt-2 w-fit max-w-[85%] rounded-lg bg-[var(--chat-field)] px-3 py-1.5 text-xs text-red-600 dark:text-red-400 shadow-sm"
            >
              {error}
            </p>
          )}
          <div ref={endRef} />
        </div>

        {/* The Inbox's composer: one pill on the paper, the round green send
            beside the text. */}
        <div className="shrink-0 px-4 pb-3 pt-1 sm:px-6">
          <div className="flex items-end gap-1 rounded-3xl bg-[var(--chat-field)] py-1.5 pl-3 pr-1.5 shadow-sm">
            <textarea
              aria-label={t("chatSim.placeholder")}
              placeholder={t("chatSim.placeholder")}
              value={text}
              rows={1}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send();
                }
              }}
              className="max-h-32 min-h-[2.25rem] flex-1 resize-none self-center overflow-y-auto bg-transparent px-2 py-2 text-sm text-[var(--chat-ink)] placeholder:text-[var(--chat-stamp)] focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={send}
              aria-label={t("chatSim.send")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-40"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M3.4 20.4l17.45-7.48a1 1 0 0 0 0-1.84L3.4 3.6a.993.993 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
