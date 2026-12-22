Phase W2: patient lab results, the message thread and composer, active
sessions, the calendar feed and the access log now render in Spanish
([issue #447](https://github.com/DocForum/docforum-web/issues/447)).
Flag and status labels, dynamic accessible names, error copy and counts use
`t()` with ICU plurals; lab test names and values are never translated. Adds
`PatientRecords.es.test.tsx` and full `es` catalogue entries.
