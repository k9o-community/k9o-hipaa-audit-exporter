# Illustrative: shows the shape of the call. Replace the placeholders for your project.
curl -X POST "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/export/run" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "log_types": [
      "phi_access",
      "disclosure"
    ],
    "since": "<since-iso-8601>",
    "until": "<until-iso-8601>",
    "format": "csv"
  }'
