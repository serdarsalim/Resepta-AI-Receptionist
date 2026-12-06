# 0001 — Resepta becomes Autotakt

Date: 2026-12-06. Decided by Serdar.

**Decision.** The self-serve appointment product is shown to users as
Autotakt, with the Autotakt arches mark. The app answers on
`get.autotakt.dev`, the demo on `try.autotakt.dev`, the help center at
`get.autotakt.dev/help`.

**Why.** One company, one logo: autotakt.dev's "Start now" sends visitors
into this app, and landing in a product with another name made it look like
someone else's. Nudge (enterprise) already shows as Autotakt and holds
`app.`, `demo.`, `docs.` and `help.autotakt.dev`, so this app took `get.`
(Serdar's pick over desk./my./go.) and `try.`. There were no users, so
everything changed at once with no migration.

**Kept.** The repo, Vercel project (`resepta`) and internal identifiers
(`randevu`, `resepta_*` Retell analysis keys, browser storage keys, embed
message types) keep their names: they are invisible, and renaming the Retell
keys would break live agents.

**Open.** The resepta.xyz domains still point at the project; redirecting or
dropping them is undecided. Google consent-screen verification is requested
once get.autotakt.dev/privacy serves the new build.
