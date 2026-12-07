# Illustrative: shows the shape of the call. Replace the placeholders for your project.
curl -X GET "<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api/gap?since=<since-iso-8601>&until=<until-iso-8601>" \
  -H "Authorization: Bearer <operator-token>"
