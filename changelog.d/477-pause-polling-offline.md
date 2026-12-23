Pause background polling while the browser is offline
([issue #477](https://github.com/DocForum/docforum-web/issues/477)).
Interval refetches share `onlinePollingInterval` from `src/query-client.ts`
and stop while React Query's `onlineManager` reports offline; on reconnect
each query resumes with one refetch and schedules its interval again.
Mutations keep their existing offline retry behaviour.
