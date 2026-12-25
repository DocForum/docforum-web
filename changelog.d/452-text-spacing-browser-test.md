Added a Playwright helper that injects the WCAG 1.4.12 text-spacing
overrides (line height 1.5, paragraph spacing 2em, letter spacing 0.12em and
word spacing 0.16em). The `a11y-light` accessibility suite now checks the
login, patient home, booking, appointment detail, doctor dashboard, facility
queue and admin overview screens for clipped text or horizontal overflow,
with the header actions allowed to wrap so they do not clip under the
overrides.

Closes [#452](https://github.com/DocForum/docforum-web/issues/452).
