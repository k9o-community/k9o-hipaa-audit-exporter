import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // List platform PHI access events in a window that no reported event matches.
  const until = new Date();
  const since = new Date(until.getTime() - 7 * 24 * 60 * 60 * 1000);
  const view = await hipaa.gaps.view({ query: { since: since.toISOString(), until: until.toISOString() } });
  const gap = view.gap.phi_access;
  console.log(gap.platform_events, gap.matched, gap.unmatched, gap.unmatched_events);
} catch (error) {
  // HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION or INVALID_REQUEST_BODY: the window is wrong.
  // HIPAA_AUDIT_EXPORTER_LEDGER_READ_FAILED: the ledger could not be read.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
