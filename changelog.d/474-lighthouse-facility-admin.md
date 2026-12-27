Phase W7: Lighthouse CI measures the facility and admin screens
([issue #474](https://github.com/DocForum/docforum-web/issues/474)).
Added `?previewRole=facility#/facility`, `#/facility/insights`,
`?previewRole=admin#/admin` and `#/admin/audit` to the measured URLs, and added
mock fixture rows for the admin audit tables so the preview renders a realistic
page. Shared budget thresholds are unchanged.
