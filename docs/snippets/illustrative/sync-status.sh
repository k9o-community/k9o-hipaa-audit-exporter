# Illustrative: shows the shape of the call. Replace the placeholders for your project.

# Where the platform sync is.
curl -X GET "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/sync/status" \
  -H "Authorization: Bearer <operator-token>"
