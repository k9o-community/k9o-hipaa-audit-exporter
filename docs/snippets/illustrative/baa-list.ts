// Illustrative: shows the shape of the call. Replace the placeholders for your project.
// List the registered business associate agreements, soonest renewal first.

import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaaAuditExporter = k9o.extensions.get("hipaa-audit-exporter");

try {
  const result = await hipaaAuditExporter.baa.list();
  console.log(result);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
}
