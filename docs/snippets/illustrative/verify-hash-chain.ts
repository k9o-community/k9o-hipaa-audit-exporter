import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Verify the hash chain of a stored export run.
  const check = await hipaa.hashChain.verify({ body: { run_id: "<run-id>" } });
  console.log(check.run_id, check.valid, check.brokenIndex);
} catch (error) {
  // HIPAA_AUDIT_EXPORTER_HASH_CHAIN_INVALID: the run is unknown, or a stored record no longer matches its hash.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
