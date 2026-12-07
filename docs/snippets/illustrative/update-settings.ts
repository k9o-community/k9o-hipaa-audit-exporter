import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Turn the daily scheduled export on. The call replaces the settings with its input, so read them first and send them all back.
  const current = await hipaa.settings.read();
  const updated = await hipaa.settings.update({ body: { ...current, scheduled_export_enabled: true } });
  console.log(updated.scheduled_export_enabled, updated.export_format, updated.scheduled_export_log_types);
} catch (error) {
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
