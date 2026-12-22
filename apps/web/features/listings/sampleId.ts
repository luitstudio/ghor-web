// Local design-review dataset ids (apps/api/prisma/dev-sample/seed.ts — keep in sync).
// Plain module (no 'use client') so non-component code such as approval.ts can use it.
export const SAMPLE_ID_PREFIX = 'dec0de00-5a3e-4000-';

export function isSampleListing(id: string | null | undefined) {
  return !!id && id.startsWith(SAMPLE_ID_PREFIX);
}
