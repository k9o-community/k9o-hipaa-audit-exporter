# Illustrative: shows the shape of the call. Replace the placeholders for your project.

# Report PHI disclosure events (source reported).
curl -X POST "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/ingest/disclosure" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json" \
  -d '{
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
}'
