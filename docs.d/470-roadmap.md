---
file: ROADMAP.md
section: Phase W7 — Platform quality: reliability, accessibility, performance, testing
---
- [x] Load the QR library only on order detail. Tracked as [issue #470](https://github.com/DocForum/docforum-web/issues/470): `OrderQrCode` imports `qrcode` on first render, keeps a same-size placeholder with the same accessible name, shows the token for manual entry if the library can't load, and printing waits for the code.
