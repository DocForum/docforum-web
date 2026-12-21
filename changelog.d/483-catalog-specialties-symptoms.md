Catalog console specialties and symptoms now use docforum-core's real
`/admin/specialties` and `/admin/symptoms` routes
([issue #483](https://github.com/DocForum/docforum-web/issues/483)).
The two tabs filter and page client-side, hide the usage count, map duplicate
name/slug 409s to field errors, keep specialty slugs read-only after creation,
and send symptom mappings as a full replacement set with weights validated to
1–5. Medications and lab tests stay on the assumed generic catalog contract.
