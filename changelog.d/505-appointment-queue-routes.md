Phase W2: wired patient check-in and live queue position to docforum-core's
real `POST /appointments/:id/check-in` and `GET /appointments/:id/queue`
routes using `{ position, estimatedWaitMinutes, checkedInAt, startedAt }`,
derived phases client-side, stopped polling once `startedAt` is set, mapped
check-in `409` responses to specific copy, and added MSW handlers for both
routes ([issue #505](https://github.com/DocForum/docforum-web/issues/505)).
