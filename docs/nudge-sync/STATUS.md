**Synced to Nudge 6d0f7ac0 (2026-12-05). Every Nudge change since 741922d5 is triaged in `triage-2026-12-06.md`: ported, queued or skipped with a reason.**


# Nudge → Resepta sync: status

**Needs you:** Sealing the stored WhatsApp and calendar keys (P17) waits for you to create a dedicated secret in the Convex environment. Whether a cancelled booking should come back by Undo or from a Cancelled list (P38) is your call.

**New since last time (2026-12-06):**
- Calendar side panel: the Team list folds, a box before a search line ticks everyone or no one, any person can be unticked, smaller boxes and names that wrap.
- Calendar on a phone: one row with a panel button, the month and the arrows; the button shows the small month and the team in place of the grid; Today and the view menu sit under the grid.
- The calendar's List view has thin lines between bookings.
- A new booking or block you have typed into no longer closes on a stray click outside or Escape; Cancel still closes it.
- Voice agents send their engine in Retell's new format. Without it every agent publish fails after 31 January 2027.
- A web address in a WhatsApp message is a link that opens in a new tab.
- A Turkish customer with a stray Arabic-letter word in a call still has their language learned.
- On a phone, opening the keyboard in a WhatsApp conversation keeps the thread and the box in view.
- A hover label near the bottom of the window opens above; a variable chip never breaks across two lines.

**Ready to look at:** The calendar at desktop and phone width, light and dark: the Team list (fold, search, the everyone box, untick the last person), the phone's panel button, Today and the view menu at the foot, the List view's lines. Start a new booking, type a name, click outside: it stays. On a phone: tap the WhatsApp box in a conversation. A voice agent: change its model in /admin and publish once, then check the agent in Retell shows the model.

**Before shipping:** Nothing new needs a backfill or a Convex field this time. The voice engine change was typechecked, not run against Retell: one model publish from /admin (or a new agent) proves it before the January cutoff. Older items still stand: Deploy Convex first (new tables agentTests; new optional fields on retellAgents, calls, waTemplates, usageMonthly). Subscribe the Meta app to template_category_update. Check on one real call that inbound answers with the published version. After the deploy run `customers:backfillSearch` and `threads:backfill`, or search finds nobody. SITE_URL must be set in Convex for pictures inside emails to load (it already is if unsubscribe links work). The email window adds the emailSignatures table and a field on memberships; deploy Convex before the frontend or Compose will fail to load signatures. Learning a customer's language adds one optional field on customers; no backfill. Member photos add one optional field on memberships; no backfill. First sentences add optional fields on voice agents and customers; no backfill and no agent Update: each business adds Opener to its opening line on the agent page. Requested callbacks add the callbacks table and two optional fields on calls; deploy Convex first. Each agent needs Update (template v16) before it captures a callback time. One real callback is owed before you rely on it.

**Up next:** P37 (drag a drawn slot with its popover open, popover placement). Then the backlog in `triage-2026-12-06.md`, top first: dark-mode white flash on reload, phone Inbox header and Details, a pasted number bringing its country, the chat agent's five fixes, the agent suggestion inside the message box, Inbox dates past 30 days, email Cc and Reply all. Two Nudge changes contradict Resepta rules and wait for you: every button a pill, and a card's title and Add moving inside the card.
