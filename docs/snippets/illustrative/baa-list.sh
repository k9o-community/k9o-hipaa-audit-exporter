# Illustrative: shows the shape of the call. Replace the placeholders for your project.

# List the registered business associate agreements, soonest renewal first.
curl -X GET "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/baa" \
  -H "Authorization: Bearer <operator-token>"
