Phase W2: patients can edit their own full name and date of birth in a
"Personal details" section on `/patient/settings`, through core's real
`GET`/`PATCH /patients/me`. Saves send the version they were based on
(`ifMatch` in `src/services/api-client.ts`); a `412` or `428` keeps the edits,
shows the latest saved values and asks for a review before saving again
([issue #416](https://github.com/DocForum/docforum-web/issues/416)).
