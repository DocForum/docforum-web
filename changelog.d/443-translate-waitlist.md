Phase W2: the waitlist and its offer banner now render in Spanish
([issue #443](https://github.com/DocForum/docforum-web/issues/443)). Every
user-visible string in `WaitlistManager.tsx`, `WaitlistOfferBanner.tsx`,
`JoinWaitlistDialog.tsx` and `WaitlistPage.tsx` — including the skeleton
label, the error copy and the leave dialog — goes through `t()` with stable
`waitlist.*` ids, with the full `es` translation next to the English source.

`WINDOW_LABEL` is now `windowLabel(value, t, locale)` in
`src/features/waitlist/window-label.ts`: the hours come from the locale's own
clock (`Intl.DateTimeFormat`) instead of a hard-coded "12pm"/"5pm". The slot
time in the banner and the countdown also follow the active locale. The
countdown keeps its `m:ss` digits and gains a translated ICU-plural sentence
as the timer's accessible name; `aria-live="off"` stays on the timer so the
once-a-second change is not announced.

New `src/features/waitlist/components/Waitlist.es.test.tsx` renders the
manager, empty state, offer banner and join dialog against the Spanish
catalogue. No API shape assumed.
