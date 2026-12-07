import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Run an export after the approver has approved it.
  // The log types, dates and format come from the approved request, not from this input.
  const run = await hipaa.exportRuns.create({ body: { request_id: "<request-id>" } });
  if (run.status === "ran") {
    console.log(run.run_id, run.record_count, run.root_hash, run.source_counts);
  } else {
    // { status: "already_ran", request_id, run_id }: the request ran before and exports nothing more.
    console.log(run.status, run.run_id);
  }
} catch (error) {
  // HIPAA_AUDIT_EXPORTER_EXPORT_NOT_APPROVED: unknown, not approved yet, expired after 7 days, or the approved record differs.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
