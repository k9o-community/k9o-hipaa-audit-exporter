# Illustrative: shows the shape of the call. Replace the placeholders for your project.
curl -X POST "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/baa/register" \
  -H "Authorization: Bearer <operator-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "associate_name": "<associate-name>",
    "effective_date": "2026-01-01",
    "renewal_date": "2027-01-01"
  }'
