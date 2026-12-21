Order detail now lists every fulfilment record for the order under
"Where your items are", showing the receiving facility, routed date and each
item's status badge
([issue #485](https://github.com/DocForum/docforum-web/issues/485)).
Orders with one record keep the existing single-facility line; orders with
zero records hide the section so the existing choose-a-facility action
applies. The section is hidden for dependents because core's endpoint is
session-owned.
