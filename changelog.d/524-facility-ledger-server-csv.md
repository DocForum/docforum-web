Phase W5: the facility payout ledger's CSV export now downloads
docforum-core's own file, `GET /payments/facility/ledger.csv`
([issue #524](https://github.com/DocForum/docforum-web/issues/524)), under the
server's file name, with indeterminate "Preparing your file…" progress and a
working Cancel. **The columns change for finance users:** the file now has
`date,intent_id,status,asset,amount_smallest_unit,amount,transaction_hash`
(one decimal `amount` beside the exact smallest-unit amount), in place of the
browser-built file's eleven columns, so a spreadsheet or import that reads
columns by name needs updating. Against an older backend that answers that
route with `404`, the export falls back to the previous paged builder and its
columns.
