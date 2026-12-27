Phase W3: doctors pick an order's price from the facility's current price list
instead of typing a catalog code
([issue #427](https://github.com/DocForum/docforum-web/issues/427)).
Items without an XLM price in force are marked "price on request" and can't be
picked. A facility with no published prices switches the form to a manual
amount. If the price is withdrawn before submit, the form explains it and
reloads the list.
