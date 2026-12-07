// Illustrative: shows the shape of the call. Replace the placeholders for your project.
// Report PHI disclosure events (source reported).

import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaaAuditExporter = k9o.extensions.get("hipaa-audit-exporter");

try {
  const result = await hipaaAuditExporter.disclosures.ingest({
    body: {
      "events": [
        {
          "event_id": "<event-id>",
          "occurred_at": "2026-01-01T00:00:00Z",
          "actor_id": "<actor-id>",
          "phi_category": "<phi-category>",
          "recipient_class": "<recipient-class>",
          "disclosure_basis": "<disclosure-basis>"
        }
      ]
    },
  });
  console.log(result);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
}
