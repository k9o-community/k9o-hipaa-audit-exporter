import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Propose an export of PHI access and disclosure records for the last 24 hours. Nothing is generated until a second admin approves it.
  const until = new Date();
  const since = new Date(until.getTime() - 24 * 60 * 60 * 1000);
  const proposal = await hipaa.exportRuns.create({
    body: {
      log_types: ["phi_access", "disclosure"],
      since: since.toISOString(),
      until: until.toISOString(),
      format: "csv",
    },
  });
  // { status: "pending_approval", request_id, pending_change_id }: keep request_id, the run uses it.
  console.log(proposal.status, proposal.request_id, proposal.pending_change_id);
} catch (error) {
  // HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION or INVALID_REQUEST_BODY: the request is wrong.
  // HIPAA_AUDIT_EXPORTER_MAX_RUNS_EXCEEDED: the daily ceiling is reached.
  // HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE: the hipaa_export_requests collection is missing or lacks a column.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
