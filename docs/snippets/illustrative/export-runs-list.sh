# Illustrative: shows the shape of the call. Replace the placeholders for your project.

# List the stored export runs, newest first.
curl -X GET "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/export/runs" \
  -H "Authorization: Bearer <operator-token>"
