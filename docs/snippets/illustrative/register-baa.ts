import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Register a business associate agreement.
  const baa = await hipaa.baa.register({ body: { associate_name: "<associate-name>", effective_date: "2026-01-01", renewal_date: "2027-01-01" } });
  console.log(baa.baa_id, baa.status, baa.renewal_date);
} catch (error) {
  // HIPAA_AUDIT_EXPORTER_BAA_ALREADY_REGISTERED: an active agreement exists for this associate.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
