"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import type { Id } from "../../convex/_generated/dataModel";
import { useLanguage } from "@/lib/LanguageProvider";
import {
  addLocalDays,
  formatDayHeading,
  localeFor,
  startOfLocalDay,
  startOfLocalWeek,
} from "@/lib/datetime";
import { useAnchoredPanel } from "@/lib/useAnchoredPanel";
import { staffSwatch, staffSwatchInk } from "@/lib/staffTint";
import { buttonClass } from "./Control";
import { addMonths, startOfMonth } from "./MonthGrid";
import { StaffColorPicker } from "./StaffColorPicker";
import { foldSearch } from "../../convex/lib/customerSearch";

// The calendar's side panel, Google Calendar's left column (Nudge's
// CalendarPanel, 2026-10-12 there): a small month to jump with, and the
// business's team as a tick list that filters the grid (no services list
// since 2026-10-21, Serdar: who is booked is the question). The team list is
// also the colour key: every box wears the person's colour, and an
// owner recolours someone from the dot on their row, the same picker as the
// Team card's.
//
// The lists drive the same per-viewer filters as the toolbar's pickers, which
// stand in for the panel on a phone and while it is closed, so a filter is
// never hidden (InboxView's rule: a sticky filter you cannot see is the
// version of this that traps people). Empty means everything. Every row can
// be unticked, the last one too (Nudge 41e0cc9e, 2026-11-26): the box before
// the search ticks everyone or no one, and the next tick from nothing shows
// just that person.

// The team list's row for bookings with nobody on them.
export const UNASSIGNED = "unassigned";

// The filter that shows nobody. Empty means all, so "none" needs a value of
// its own.
export const NO_STAFF = "none";

const HOVER_ONLY =
  "opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100";

// Folded or open, per browser (Nudge c86f1f1e: a long team pushes the rest
// off the panel).
const TEAM_OPEN_KEY = "resepta.calendar.teamOpen";

// The ids a filter shows, where empty (or nothing still known) means all.
export function shownIds(filter: readonly string[], all: readonly string[]): string[] {
  if (filter.includes(NO_STAFF)) return [];
  const known = filter.filter((id) => all.includes(id));
  return known.length === 0 ? [...all] : known;
}

// One tick on an inclusion filter. Ticking back to everything stores empty
// again; unticking the last one stores NO_STAFF.
export function toggled(filter: readonly string[], all: readonly string[], id: string): string[] {
  const base = shownIds(filter, all);
  const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
  if (next.length === 0) return [NO_STAFF];
  return all.every((x) => next.includes(x)) ? [] : next;
}

export type PanelStaff = { _id: Id<"staff">; name: string; color: string; active: boolean };

export function CalendarPanel({
  anchor,
  highlight,
  onPickDay,
  staff,
  withUnassigned,
  staffFilter,
  onStaffFilter,
  isOwner,
  className = "",
}: {
  anchor: number;
  // The days the main view shows, banded on the small month (day and week).
  highlight: { from: number; to: number } | null;
  onPickDay: (day: number) => void;
  // The same for people: everyone on the team, plus a deactivated person a
  // booking in view still names.
  staff: PanelStaff[];
  // An "Unassigned" row, for bookings with nobody on them.
  withUnassigned: boolean;
  staffFilter: string[];
  onStaffFilter: (next: string[]) => void;
  // An owner recolours people from their row; a member reads the key.
  isOwner: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  // Open until someone folds it; read after mount so the server render and
  // the first client render agree.
  const [teamOpen, setTeamOpen] = useState(true);
  useEffect(() => {
    try {
      setTeamOpen(window.localStorage.getItem(TEAM_OPEN_KEY) !== "0");
    } catch {
      // Storage refused: stays open.
    }
  }, []);
  const toggleTeam = () =>
    setTeamOpen((open) => {
      try {
        window.localStorage.setItem(TEAM_OPEN_KEY, open ? "0" : "1");
      } catch {
        // Storage refused: folds for this visit only.
      }
      return !open;
    });
  const teamListId = useId();

  const staffIds = [...staff.map((s) => s._id as string), ...(withUnassigned ? [UNASSIGNED] : [])];
  const shownStaff = shownIds(staffFilter, staffIds);
  const needle = foldSearch(query.trim());
  const matching = needle ? staff.filter((s) => foldSearch(s.name).includes(needle)) : staff;
  const unassignedMatches = withUnassigned && (!needle || foldSearch(t("appointments.unassigned")).includes(needle));

  // Who holds which colour among the ACTIVE team, for the picker's greyed
  // swatches (the Team card's rule, lib/staffColors.ts).
  const takenFor = (staffId: string) =>
    new Map(
      staff
        .filter((s) => s.active && s._id !== staffId)
        .map((s) => [s.color, s.name] as const),
    );

  return (
    <aside
      id="calendar-panel"
      aria-label={t("calendar.panelLabel")}
      className={`w-full shrink-0 flex-col gap-4 ${className}`}
    >
      <MiniMonth anchor={anchor} highlight={highlight} onPick={onPickDay} />

      {staffIds.length > 1 && (
        <section aria-label={t("staff.title")}>
          {/* The heading folds the list, Nudge's people list (2026-12-02). */}
          <h3 className="mb-1 flex h-7 items-center">
            <button
              type="button"
              aria-expanded={teamOpen}
              aria-controls={teamListId}
              onClick={toggleTeam}
              className={`${buttonClass("quiet", "xs")} w-full justify-start pl-1`}
            >
              <span className="flex w-6 shrink-0 items-center">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={teamOpen ? "rotate-90" : undefined} aria-hidden>
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </span>
              <span className="text-xs">{t("staff.title")}</span>
            </button>
          </h3>
          <div id={teamListId} hidden={!teamOpen}>
            {/* Everyone or no one, then a quiet search line (Nudge af20e5c2,
                15189842, 7d868d67). */}
            <div className="mb-1 flex items-center gap-1">
              <TickRow
                iconOnly
                label={t("calendar.allTeam")}
                checked={shownStaff.length === staffIds.length}
                mixed={shownStaff.length > 0 && shownStaff.length < staffIds.length}
                color="var(--muted-strong)"
                ink="var(--background)"
                onToggle={() => onStaffFilter(shownStaff.length === staffIds.length ? [NO_STAFF] : [])}
              />
              <div className="mr-2 flex h-7 min-w-0 flex-1 items-center gap-1.5 border-b border-[var(--border)] px-1 transition-colors focus-within:border-[var(--muted-strong)]">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("calendar.searchTeam")}
                  aria-label={t("calendar.searchTeam")}
                  className="min-w-0 flex-1 bg-transparent text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)]"
                />
                {query ? (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setQuery("")}
                    aria-label={t("common.close")}
                    className="-mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--control-hover)] hover:text-[var(--foreground)]"
                  >
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                ) : (
                  <span className="-mr-1 flex h-5 w-5 shrink-0 items-center justify-center text-[var(--muted)]" aria-hidden>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>
                  </span>
                )}
              </div>
            </div>
            {matching.length === 0 && !unassignedMatches && (
              <p role="status" className="px-1 py-1.5 text-xs text-[var(--muted-strong)]">
                {t("calendar.noTeamMatch")}
              </p>
            )}
            <ul>
              {matching.map((person) => (
                <li
                  key={person._id}
                  className="group flex items-center gap-1 rounded-md hover:bg-[var(--row-hover-bg)]"
                >
                  <TickRow
                    label={person.name}
                    checked={shownStaff.includes(person._id)}
                    color={staffSwatch(person.color)}
                    ink={staffSwatchInk(person.color)}
                    onToggle={() => onStaffFilter(toggled(staffFilter, staffIds, person._id))}
                  />
                  {isOwner && person.active && (
                    <StaffColorPicker
                      staffId={person._id}
                      name={person.name}
                      color={person.color}
                      taken={takenFor(person._id)}
                      className={HOVER_ONLY}
                    />
                  )}
                </li>
              ))}
              {unassignedMatches && (
                <li className="group flex items-center gap-1 rounded-md hover:bg-[var(--row-hover-bg)]">
                  <TickRow
                    label={t("appointments.unassigned")}
                    checked={shownStaff.includes(UNASSIGNED)}
                    color={staffSwatch(undefined)}
                    ink={staffSwatchInk(undefined)}
                    onToggle={() => onStaffFilter(toggled(staffFilter, staffIds, UNASSIGNED))}
                  />
                </li>
              )}
            </ul>
          </div>
        </section>
      )}
    </aside>
  );
}

// A row that IS the tick box: Google's coloured square, the whole row the
// target. 14px box with a thinner edge, names wrap instead of being cut off
// (Nudge 3671efe7, 9c15a9bd). `mixed`: some but not all, for the
// everyone-box; `iconOnly`: the box alone, its label for screen readers.
function TickRow({
  label,
  checked,
  mixed = false,
  iconOnly = false,
  color,
  ink,
  onToggle,
}: {
  label: string;
  checked: boolean;
  mixed?: boolean;
  iconOnly?: boolean;
  color: string;
  ink: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? "mixed" : checked}
      onClick={onToggle}
      className={`flex min-h-8 min-w-0 items-center gap-2.5 rounded-md px-1 py-1.5 text-left text-xs ${
        iconOnly ? "w-7 shrink-0 hover:bg-[var(--row-hover-bg)]" : "flex-1"
      }`}
    >
      <span
        aria-hidden
        className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]"
        style={{ borderColor: color, backgroundColor: checked || mixed ? color : "transparent" }}
      >
        {mixed ? (
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round">
            <path d="M6 12h12" />
          </svg>
        ) : (
          checked && (
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          )
        )}
      </span>
      <span className={iconOnly ? "sr-only" : "min-w-0 flex-1 break-words leading-snug"}>{label}</span>
    </button>
  );
}

// The small month. It follows the main view; its own arrows page it until the
// main view moves again. Today is the filled circle, the days on screen a band.
// Google's size (Nudge 14e9ee88): 24px rows with no gap, 11px dates, a 12px
// title; the 24px day target is unchanged.
function MiniMonth({
  anchor,
  highlight,
  onPick,
}: {
  anchor: number;
  highlight: { from: number; to: number } | null;
  onPick: (day: number) => void;
}) {
  const { t, language } = useLanguage();
  const locale = localeFor(language);
  const [today] = useState(() => startOfLocalDay(Date.now()));
  // Paged from the main view's month; reset whenever the main view moves.
  const [nav, setNav] = useState({ base: anchor, offset: 0 });
  const offset = nav.base === anchor ? nav.offset : 0;
  const month = addMonths(startOfMonth(anchor), offset);
  const monthIndex = new Date(month).getMonth();
  const first = startOfLocalWeek(month);
  const days = Array.from({ length: 42 }, (_, i) => addLocalDays(first, i));
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(month));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const lit = (day: number | undefined) =>
    highlight !== null && day !== undefined && day >= highlight.from && day < highlight.to;
  const arrow =
    "rounded-md p-1 text-[var(--muted-strong)] transition-colors hover:bg-[var(--control-hover)] hover:text-[var(--foreground)]";

  return (
    <div>
      <div className="mb-1 flex items-center justify-between pl-1">
        <span className="text-xs font-medium">{title}</span>
        <div className="flex items-center">
          <button
            type="button"
            aria-label={t("appointments.previous")}
            className={arrow}
            onClick={() => setNav({ base: anchor, offset: offset - 1 })}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={t("appointments.next")}
            className={arrow}
            onClick={() => setNav({ base: anchor, offset: offset + 1 })}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-[10px] leading-4 text-[var(--muted-strong)]">
        {days.slice(0, 7).map((d) => (
          <span key={d} className="py-0.5">
            {weekday.format(new Date(d))}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] leading-4">
        {days.map((d, i) => {
          const inBand = lit(d);
          const col = i % 7;
          const bandStart = inBand && (col === 0 || !lit(days[i - 1]));
          const bandEnd = inBand && (col === 6 || !lit(days[i + 1]));
          const isToday = d === today;
          const outside = new Date(d).getMonth() !== monthIndex;
          return (
            <div
              key={d}
              className={`flex h-6 items-center justify-center ${
                inBand ? "bg-[color-mix(in_srgb,var(--accent)_14%,transparent)]" : ""
              } ${bandStart ? "rounded-l-full" : ""} ${bandEnd ? "rounded-r-full" : ""}`}
            >
              <button
                type="button"
                onClick={() => onPick(d)}
                aria-label={formatDayHeading(d, language)}
                aria-current={isToday ? "date" : undefined}
                className={`flex h-6 w-6 items-center justify-center rounded-full tabular-nums transition-colors ${
                  isToday
                    ? "bg-[var(--accent)] font-medium text-white"
                    : `hover:bg-[var(--control-hover)] ${outside ? "text-[var(--muted)]" : ""}`
                }`}
              >
                {new Date(d).getDate()}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// The toolbar's stand-in for one of the panel's lists, on a phone and while
// the panel is closed: an outlined pill naming what is shown ("All team",
// one name, "2 people"), opening the same tick list. Same pill as Today and
// the view menu across the row (Google's balance); no amber, a filter is not
// an unsaved state.
export function FilterPicker({
  allLabel,
  countLabel,
  options,
  value,
  onChange,
}: {
  allLabel: string;
  countLabel: (n: number) => string;
  // `color`: a person's swatch, so the picker is where you learn who is which.
  options: { id: string; label: string; color?: string; ink?: string }[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const { triggerRef, panelRef, pos, open, toggle } = useAnchoredPanel(256, 320);
  const all = options.map((o) => o.id);
  const shown = shownIds(value, all);
  const label =
    shown.length === all.length
      ? allLabel
      : shown.length === 1
        ? (options.find((o) => o.id === shown[0])?.label ?? allLabel)
        : countLabel(shown.length);
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={buttonClass("pill", "sm")}
      >
        <span className="max-w-[10rem] truncate">{label}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            style={{ position: "fixed", top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width }}
            className="menu-surface thin-scroll z-[100] max-h-80 overflow-y-auto rounded-lg py-1"
          >
            {options.map((o) => {
              const checked = shown.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={checked}
                  onClick={() => onChange(toggled(value, all, o.id))}
                  className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-sm transition-colors hover:bg-[var(--row-hover-bg)]"
                >
                  <span
                    aria-hidden
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-2"
                    style={{
                      borderColor: o.color ?? "var(--switch-on)",
                      backgroundColor: checked ? (o.color ?? "var(--switch-on)") : "transparent",
                    }}
                  >
                    {checked && (
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={o.ink ?? "#ffffff"} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
