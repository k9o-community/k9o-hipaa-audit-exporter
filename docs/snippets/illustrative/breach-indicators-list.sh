# Illustrative: shows the shape of the call. Replace the placeholders for your project.

# List the detected breach indicators, newest first.
curl -X GET "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/breach-indicators" \
  -H "Authorization: Bearer <operator-token>"
