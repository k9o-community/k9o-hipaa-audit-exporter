// Illustrative: shows the shape of the call. Replace the placeholders for your project.
// List the detected breach indicators, newest first.

import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaaAuditExporter = k9o.extensions.get("hipaa-audit-exporter");

try {
  const result = await hipaaAuditExporter.breachIndicators.list();
  console.log(result);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
}
