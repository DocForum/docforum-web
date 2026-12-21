// Development-only React Query Devtools (issue #476). Dynamically imported by
// src/main.tsx only when import.meta.env.DEV is true, so it never ships in a
// production or PR preview build (`npm run check:dist` and
// `npm run check:preview` enforce that).
//
// The toggle sits bottom-right while the mock DevPanel (src/mocks/DevPanel.tsx)
// sits bottom-left, so the two never overlap. Query data can contain fake
// personal data in mock mode, so never render this outside a DEV build.
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

export function QueryDevtools() {
  return <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />;
}
