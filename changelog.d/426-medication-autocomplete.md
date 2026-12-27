Phase W3: the prescription form searches docforum-core's medication vocabulary
(`GET /medications?q=`, [issue #426](https://github.com/DocForum/docforum-web/issues/426)).
A pick sends `medicationId`. "Use an unlisted medication" keeps the doctor's own
text as `drugName` and says it will be flagged for the pharmacist. Text that was
typed but never chosen is not sent.
