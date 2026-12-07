# Illustrative: shows the shape of the call. Replace the placeholders for your project.
# PUT replaces the settings: send every setting you want to keep.
curl -X PUT "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/settings" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "enable_breach_indicator_scanning": true,
    "enable_hash_chain_signing": true,
    "enable_platform_audit_sync": true,
    "scheduled_export_enabled": true,
    "platform_sync_backfill_days": 30,
    "platform_sync_max_pages": 10,
    "gap_match_window_seconds": 300,
    "phi_access_log_retention_days": 2190,
    "export_format": "both",
    "scheduled_export_log_types": [
      "phi_access",
      "disclosure",
      "breach_indicators"
    ],
    "max_export_runs_per_day": 10,
    "baa_renewal_alert_days": 30,
    "breach_indicator_severity_threshold": "medium"
  }'
