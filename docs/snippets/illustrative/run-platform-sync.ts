import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Read the project audit log into the platform event source now.
  const sync = await hipaa.sync.run();
  console.log(sync.status, sync.seen, sync.stored, sync.duplicates, sync.skipped);
} catch (error) {
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
