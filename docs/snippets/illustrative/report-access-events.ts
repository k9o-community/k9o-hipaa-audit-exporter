import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Report PHI access events from your application. Field names and record identifiers only, never PHI values.
  const report = await hipaa.phiAccess.ingest({
    body: {
      events: [
        {
          event_id: "<event-id>",
          occurred_at: new Date().toISOString(),
          actor_id: "<actor-id>",
          phi_field: "patients.diagnosis",
          action: "read",
          resource_id: "<record-id>",
          outcome: "success",
        },
      ],
    },
  });
  // A rejected event is not stored. Check `rejected` on every result.
  console.log(report.accepted, report.duplicates, report.rejected);
} catch (error) {
  // INGEST_BODY_TOO_LARGE or INGEST_BATCH_TOO_LARGE: send fewer events.
  // INGEST_RATE_LIMITED: wait and send again.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
