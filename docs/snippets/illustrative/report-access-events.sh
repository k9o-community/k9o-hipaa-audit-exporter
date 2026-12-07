# Illustrative: shows the shape of the call. Replace the placeholders for your project.
curl -X POST "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/ingest/phi-access" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "events": [
      {
        "event_id": "<event-id>",
        "occurred_at": "<occurred-at>",
        "actor_id": "<actor-id>",
        "phi_field": "patients.diagnosis",
        "action": "read",
        "resource_id": "<record-id>",
        "outcome": "success"
      }
    ]
  }'
