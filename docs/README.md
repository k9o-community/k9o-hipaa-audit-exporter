# HIPAA Audit Exporter

HIPAA Audit Exporter keeps PHI (protected health information) access and disclosure events from two labelled sources, and exports them with per-source counts, a gap view and a hash chain. Every export is proposed first and runs only after a second admin approves it in the platform's approval queue. It calls no outside host and holds no credential.

## Contents

1. [Quick start](#1-quick-start)
2. [What it does and does not do](#2-what-it-does-and-does-not-do)
3. [Requirements](#3-requirements)
4. [Install and configure](#4-install-and-configure)
5. [Troubleshooting](#5-troubleshooting)
6. [What it stores and where it sends data](#6-what-it-stores-and-where-it-sends-data)
7. [Limits](#7-limits)
8. [Placeholders](#8-placeholders)
9. [Where to go next](#9-where-to-go-next)

## 1. Quick start

1. Configure protected columns in the project and create the `hipaa_export_requests` collection ([section 3](#3-requirements)).
2. Enable the extension. Enabling runs the protected-columns check and saves the default settings ([section 4](#4-install-and-configure)).
3. Install the client: `npm install @k9o/core`.

Propose an export. This example asks for the PHI access and disclosure records of the last 24 hours and prints the proposal.

`snippets/illustrative/propose-export.ts`

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
import { createClient } from "@k9o/core";

const k9o = createClient({
  apiKey: process.env.K9O_API_KEY,
  orgSlug: "<org-slug>",
  projectSlug: "<project-slug>",
});

const hipaa = k9o.extensions.get("hipaa-audit-exporter");

try {
  // Propose an export of PHI access and disclosure records for the last 24 hours. Nothing is generated until a second admin approves it.
  const until = new Date();
  const since = new Date(until.getTime() - 24 * 60 * 60 * 1000);
  const proposal = await hipaa.exportRuns.create({
    body: {
      log_types: ["phi_access", "disclosure"],
      since: since.toISOString(),
      until: until.toISOString(),
      format: "csv",
    },
  });
  // { status: "pending_approval", request_id, pending_change_id }: keep request_id, the run uses it.
  console.log(proposal.status, proposal.request_id, proposal.pending_change_id);
} catch (error) {
  // HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION or INVALID_REQUEST_BODY: the request is wrong.
  // HIPAA_AUDIT_EXPORTER_MAX_RUNS_EXCEEDED: the daily ceiling is reached.
  // HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE: the hipaa_export_requests collection is missing or lacks a column.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
```

`snippets/illustrative/propose-export.sh`

```sh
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
```

The answer is `200` with `status` `pending_approval`, a `request_id` and a `pending_change_id`. A second admin approves it in the approval queue; then `POST /export/run` with `{ "request_id": "<request-id>" }` runs it once. The [usage guide](usage-guide.md#3-export-with-approval) walks through the approval and the run. More files are in [snippets/](snippets/).

## 2. What it does and does not do

It does:

- Store events your application reports (`source: reported`, tenant-asserted) and protected-column reveal events it reads from the project audit log (`source: platform`).
- Show the gap: platform reveal events that no reported event matches.
- Propose an export, and run it once after approval. A run returns the records, counts per source, the gap and a SHA-256 hash chain, and stores a copy of the records.
- Verify the hash chain of a stored run, keep a register of business associate agreements (BAAs), and list breach indicators.

It does not:

- Generate anything before a second admin approves the proposal. The extension cannot approve its own proposal or write the request record. A rejection is not visible to it: a proposal left unanswered expires after 7 days and never runs.
- Describe a reported event as platform-verified. It checks the shape of an event, not that it happened.
- Record disclosures from the platform. The project audit log has none, so disclosures come from reported events only.
- Know the patient record, purpose or allow/deny result of a platform event. A platform event names the protected column; its `resource_id` is empty and its `outcome` is `unknown`.
- Store PHI values. Events carry field names and record identifiers; an event with a secret-shaped or PHI-shaped value is rejected.
- Return CSV or PDF text, or serve a file at `csv_artifact_uri` or `pdf_artifact_uri`. The run response carries the records, the byte length and the SHA-256 of each rendering.
- Sign anything. The hash chain checks that stored records were not changed since the run; it is not a platform signature. A run given a compliance-export token also stores the platform-signed bundle untouched.
- Export `workforce_training` or `access_termination` records (no source exists; they are listed in `log_types_without_source`), or delete event rows when they pass the retention window.

## 3. Requirements

- Protected columns configured in the project. Enabling is refused with `412 HIPAA_AUDIT_EXPORTER_PHI_FIELDS_NOT_CONFIGURED` without them.
- A project collection `hipaa_export_requests` with the text columns `request_id`, `kind`, `log_types`, `since`, `until` and `format`. The extension cannot create it. Without it a proposal answers `503 HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE`. Anyone with direct write on it can release an export: give it only to the people who approve exports.
- An operator token with `PROJECT_ADMIN` for every route.
- For the platform source: read access to the project audit log, which only first-party extensions hold. Without it a sync reports the platform's error in its result.
- `@k9o/core`, the client the Quick start example imports.

## 4. Install and configure

Enabling the extension runs the protected-columns check and saves the settings. Change them on the Console **Settings** page or with `PUT /settings`; every setting has a default, so none is required. The settings that matter first:

| Setting | Default | Effect |
|---|---|---|
| `scheduled_export_enabled` | `false` | When `true`, the daily background step proposes an export. It only queues a proposal for approval. |
| `phi_access_log_retention_days` | `2190` (6 years) | The oldest `since` an export, gap or reported event may use. |
| `export_format` | `both` | `csv`, `signed-pdf` or `both`, for the scheduled proposal. |
| `max_export_runs_per_day` | `10` | Runs a UTC day. |

All 13 settings, with ranges, are in the [API reference](api-reference.md#5-settings).

**Roles and routes.**

Served at `<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api<path>`, all for `PROJECT_ADMIN`: `GET`, `PUT /settings`; `POST /export/run`; `GET /export/runs`; `POST /ingest/phi-access`; `POST /ingest/disclosure`; `POST /sync`; `GET /sync/status`; `GET /gap`; `GET /breach-indicators`; `GET /baa`; `POST /baa/register`; `POST /hash-chain/verify`. A route answers `409 EXTENSION_NOT_ENABLED` until the extension is enabled. See the [API reference](api-reference.md).

## 5. Troubleshooting

| You see | Cause | Fix |
|---|---|---|
| `503 HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE` | `hipaa_export_requests` is missing or lacks a column, or the platform did not queue the proposal. | Create the collection with the six columns. |
| `403 HIPAA_AUDIT_EXPORTER_EXPORT_NOT_APPROVED` | The request is unknown, not approved, expired, or its approved record differs from the proposal. | Wait for approval, or propose again. |
| `412 HIPAA_AUDIT_EXPORTER_PHI_FIELDS_NOT_CONFIGURED` | Enabling found no protected columns in the project. | Protect the columns, then enable again. |
| `400 HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION` | The range starts before the retention window (`phi_access_log_retention_days`). | Use a later `since`. |
| `429 HIPAA_AUDIT_EXPORTER_MAX_RUNS_EXCEEDED` | The daily ceiling (`max_export_runs_per_day`) is reached. | Run again on the next UTC day, or raise the setting. |
| `409 EXTENSION_NOT_ENABLED` | The extension is not enabled in this project. | Enable it. |
| `rejected` entries in an ingest answer | The event broke the closed shape or looks secret or PHI shaped. | Read `reason`; fix the event. |
| `429 INGEST_RATE_LIMITED` | More than 1 request a second after the burst. | Wait and send again. |
| Sync `status` `error` | The platform refused the audit-log read. | Read `actions[].error` in the result. |

Every error code, with its status and whether a retry can succeed, is in the [API reference](api-reference.md#7-errors).

## 6. What it stores and where it sends data

**Stores**, in nine tables of your project: event rows of both sources (field names, record identifiers, actor ids, times, `source`), export runs and a copy of each run's records, proposals and their state, breach indicators, BAAs, sync progress, the settings, and platform bundles. No PHI value.

**Sends**: nothing outside the project. It reads the project audit log and the protected-column names, proposes through the platform's approval queue, and with a compliance-export token fetches the platform-signed bundle.

## 7. Limits

| Limit | Value |
|---|---|
| Reported events per request; body | 100; 128 KiB |
| Ingest rate | burst of 20 requests, then 1 a second, per install |
| An event's `occurred_at` | at most 5 minutes ahead, not older than the retention window |
| Proposal lifetime | 7 days |
| Events in one export window | 200,000 |
| List routes | 200 rows, `truncated` says more exist |

## 8. Placeholders

| Placeholder | Meaning | Where to find it |
|---|---|---|
| `<gateway-url>` | The project's gateway address. | Given by the platform for your project. |
| `<project-slug>` | The slug of your project. | Given by the platform for your project. |
| `<org-slug>` | The slug of your organization. | Given by the platform for your project. |
| `K9O_API_KEY` | An API key of your project, read from the environment variable of that name. | Given by the platform for your project. |
| `<operator-token>` | An operator token with the role `PROJECT_ADMIN`. | Issued to the operator in the Console. |
| `<path>` | A route path from [section 4](#4-install-and-configure), for example `/gap`. | The route list in section 4. |
| `<request-id>` | The `request_id` a proposal returned. | The proposal answer. |
| `<run-id>` | The id of an export run. | The run answer or `GET /export/runs`. |
| `<event-id>`, `<record-id>`, `<actor-id>` | Identifiers in the events your application reports. | Your application. |
| `<associate-name>` | The business associate's name on a BAA. | Your agreement. |
| `<occurred-at>` | When an access event happened: an ISO 8601 timestamp with a time zone, such as `2026-01-01T09:30:00Z`. | Your application. |
| `<since-iso-8601>`, `<until-iso-8601>` | The start and end of a window, as ISO 8601 timestamps with a time zone. | You choose them. |

## 9. Where to go next

- [Usage guide](usage-guide.md): report events, sync, export with approval, verify, BAAs, settings.
- [API reference](api-reference.md): every route, table, setting and error.
- [Snippets](snippets/): the code files the pages quote.
