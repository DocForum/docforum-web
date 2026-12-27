Phase W7: the `qrcode` library loads only when an order's QR code is about to
render ([issue #470](https://github.com/DocForum/docforum-web/issues/470)).
The canvas keeps its size and accessible name while it loads, the order token
is shown for manual entry if the library can't load, and Print waits for the
code to be drawn.
