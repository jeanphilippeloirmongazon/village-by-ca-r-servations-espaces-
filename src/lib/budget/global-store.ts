// Next.js can bundle Server Actions and pages into separate chunks that each
// load their own copy of a module — a plain module-level `let`/`const`
// mutable array is then NOT a reliable singleton across requests (confirmed
// empirically: an in-memory store written by a Server Action was invisible
// to a page rendered right after it). Attaching the state to `globalThis`
// instead survives across chunks, the same way a Prisma client singleton is
// commonly pinned in Next.js. See docs/budget-tracking §14.

declare global {
  var __budgetFallbackStores: Record<string, unknown> | undefined;
}

export function getGlobalStore<T>(key: string, init: () => T): T {
  const registry = (globalThis.__budgetFallbackStores ??= {});
  if (!(key in registry)) {
    registry[key] = init();
  }
  return registry[key] as T;
}
