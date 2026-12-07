# HIPAA Audit Exporter API reference

Every route, table, setting and error of HIPAA Audit Exporter. For orientation, see the [README](README.md).

URL of every route: `<gateway-url>/@<project-slug>/extensions/hipaa-audit-exporter/api<path>`. Every route takes `Authorization: Bearer <operator-token>` and the role `PROJECT_ADMIN`. A route answers `409 EXTENSION_NOT_ENABLED` until the extension is enabled in the project, and `405 METHOD_NOT_ALLOWED` for a method the path does not serve.

An error answer is `{ "error": { "code", "message" } }`.

## Contents

1. [Functions](#1-functions)
2. [Routes](#2-routes)
3. [Tables](#3-tables)
4. [Schedules](#4-schedules)
5. [Settings](#5-settings)
6. [Events the extension writes](#6-events-the-extension-writes)
7. [Errors](#7-errors)

## 1. Functions

One function receives every route request. It also serves three lifecycle calls from the platform: `enable` (checks that the project has protected columns, then saves the settings), `configure` (applies changed settings) and `purge` (clears the install state and the saved settings; it deletes no other rows).

## 2. Routes

### `POST /ingest/phi-access`

Handle method: `phiAccess.ingest`

Stores a batch of PHI access events your application asserts, each with `source: reported`.

| | |
|---|---|
| Called by | operator token, from your application |
| Needs | `PROJECT_ADMIN` |
| Idempotent | yes (key: `event_id`; the first write wins) |
| Limits | 100 events and 128 KiB a request; burst of 20 requests, then 1 a second per install |

**Input**: `{ "events": [ ... ] }`, 1 to 100 events. An event holds only these fields; any other is rejected.

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `event_id` | string | yes | | 1 to 128 characters of letters, digits and `_ . : -`. |
| `occurred_at` | ISO 8601 timestamp | yes | | With a time zone (`Z` or `+hh:mm`). At most 5 minutes ahead; not older than the retention window. |
| `actor_id` | string | yes | | As `event_id`. |
| `phi_field` | string | yes | | A field name, never a value. As `event_id`. |
| `action` | string | yes | | `read`, `create`, `update`, `delete`, `export`, `print` or `search`. |
| `resource_id` | string | yes | | A record identifier, never PHI. As `event_id`. |
| `actor_role` | string | no | empty | 1 to 64 characters, same set. |
| `authorization_basis` | string | no | empty | 1 to 64 characters, same set. |
| `outcome` | string | no | `unknown` | `success`, `failure` or `denied`. |

A value that looks like a token, a key, a JWT, a long opaque string, a dashed SSN or a date is rejected.

**Output** (`200`)

| Field | Type | Notes |
|---|---|---|
| `source` | string | `reported`. |
| `received`, `accepted`, `duplicates` | integer | Events in the request; newly stored; already stored and left unchanged. |
| `rejected` | array of object | `{ index, event_id?, reason }`. A rejected event is not stored in part; the rest of the batch is. |

`reason` is one of `event_not_an_object`, `unknown_field:<name>`, `secret_shaped_field:<name>`, `missing_field:<name>`, `invalid_value:<name>`, `secret_shaped_value:<name>`, `phi_shaped_value:<name>`, `occurred_at_in_the_future` and `occurred_at_beyond_retention`.

**Errors**

| Code | Status | When | What to do |
|---|---|---|---|
| `INGEST_BODY_TOO_LARGE` | 413 | Body over 128 KiB. | Split the batch. |
| `INGEST_BATCH_TOO_LARGE` | 413 | More than 100 events. | Split the batch. |
| `INGEST_RATE_LIMITED` | 429 | The rate limit is used up. | Wait and send again. |
| `INVALID_REQUEST_BODY` | 400 | No `events` array, or it is empty. | Fix the body. |

**Example**: `snippets/illustrative/report-access-events.ts`, curl `snippets/illustrative/report-access-events.sh`

### `POST /ingest/disclosure`

Handle method: `disclosures.ingest`

As `/ingest/phi-access`, for disclosures. Required fields: `event_id`, `occurred_at`, `actor_id`, `phi_category`, `recipient_class`, `disclosure_basis` (the last three 1 to 64 characters of the same set). Optional: `resource_id` (up to 128 characters) and `outcome`. Output and errors are the same. The platform audit log has no disclosure events, so this is the only disclosure source and no gap is defined for it.

### `POST /sync`

Handle method: `sync.run`

Reads the project audit log for protected-column reveal events (`data.read.field.revealed`) and stores each as a PHI access event with `source: platform` and `phi_field` `<collection>.<column>`. It resumes where the last pass stopped. A platform failure is returned in the result, not as an error status.

| | |
|---|---|
| Called by | operator, the Console **Sync now** button |
| Needs | `PROJECT_ADMIN` |
| Idempotent | yes (an event is stored once) |
| Limits | `platform_sync_max_pages` pages a run |

**Input**: none.

**Output** (`200`)

| Field | Type | Notes |
|---|---|---|
| `status` | string | `completed`, `partial` (the page budget ran out; the next run continues), `error` or `disabled` (`enable_platform_audit_sync` is off). |
| `seen`, `stored`, `duplicates`, `skipped` | integer | Events read, newly stored, already stored, and not PHI access events. |
| `actions` | array of object | Per action: `action`, `status`, `pages`, `seen`, `stored`, `duplicates`, `skipped`, `resumable`, `watermark`, and `error` (`code`, `message`) on failure. |

**Example**: `snippets/illustrative/run-platform-sync.ts`, curl `snippets/illustrative/run-platform-sync.sh`

### `GET /sync/status`

Handle method: `sync.status`

Where the platform sync is.

| | |
|---|---|
| Called by | operator, the Console |
| Needs | `PROJECT_ADMIN` |
| Idempotent | yes |
| Limits | none |

**Output**: `enabled` (boolean) and `actions`, each with `action`, `watermark`, `last_run_at`, `last_status` (`never`, `completed`, `partial`, `error`), `last_error`, `resume_after`, `resume_before`, `resume_cursor`, `events_seen`, `events_stored`.

### `GET /gap`

Handle method: `gaps.view`

Lists platform PHI access events in a window that no reported event matches. A platform event matches a reported event with the same `phi_field` and `actor_id` within `gap_match_window_seconds` either side.

| | |
|---|---|
| Called by | operator, the Console |
| Needs | `PROJECT_ADMIN` |
| Idempotent | yes |
| Limits | at most 1,000 unmatched events listed (`truncated`) |

**Input** (query)

| Field | Type | Required | Notes |
|---|---|---|---|
| `since`, `until` | string | yes | ISO 8601 date, or date and time with an optional `Z` (no `+hh:mm` offset). `since` must not be after `until` and not older than the retention window. |

**Output**: `since`, `until` and `gap`. `gap.phi_access` has `definable`, `match_rule`, `tolerance_seconds`, `platform_events`, `matched`, `unmatched`, `truncated` and `unmatched_events` (each `event_ref`, `actor_id`, `phi_field`, `timestamp`). `gap.disclosure` has `definable: false` and a `reason`.

**Errors**: `400 INVALID_REQUEST_BODY` (a parameter is missing or malformed); `400 HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION`; `503 HIPAA_AUDIT_EXPORTER_LEDGER_READ_FAILED`.

**Example**: `snippets/illustrative/get-gap.ts`, curl `snippets/illustrative/get-gap.sh`

### `POST /export/run`

Handle method: `exportRuns.create`

Proposes an export, or runs an approved one. Nothing is generated until a second admin approves the proposal.

| | |
|---|---|
| Called by | operator |
| Needs | `PROJECT_ADMIN` |
| Idempotent | a run: yes (`request_id`; an approved request runs once). A proposal: no |
| Limits | `max_export_runs_per_day` a UTC day; 200,000 events in a window |

**Input, to propose** (no `request_id`)

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `log_types` | array of string | yes | | At least one of `phi_access`, `disclosure`, `breach_indicators`, `workforce_training`, `access_termination`. Unrecognised values are dropped. |
| `since`, `until` | string | yes | | ISO 8601 date, or date and time with an optional `Z`. `since` not after `until`, and not older than the retention window. |
| `format` | string | yes | `both` | `csv`, `signed-pdf` or `both`. An absent or unrecognised value becomes `both`. |

**Input, to run** (with `request_id`)

| Field | Type | Required | Notes |
|---|---|---|---|
| `request_id` | string | yes | From the proposal. The log types, dates and format come from the approved request record, not from the body. |
| `delegateToken` | string | no | A compliance-export token. The run also stores the platform-signed HIPAA bundle untouched. |

**Output, proposed** (`200`): `status` `pending_approval`, `request_id`, `pending_change_id` (the approval-queue id, or null).

**Output, run** (`200`): `status` `ran`, `request_id`, `run_id`, `log_types`, `since`, `until`, `format`, `record_count`, `root_hash`, `completed_at`, `platform_bundle_sealed` (boolean), `mcPending` (always `false`), `csv_artifact_uri` and `pdf_artifact_uri` (a reference, or null when the format excludes it), `artifacts` (per rendering: `format`, `uri`, `bytes`, `artifact_hash`), `records`, `source_counts` (per `phi_access` and `disclosure`: `reported` and `platform`), `gap`, `log_types_without_source` and `source_notice`. Each record has `source`, `event_ref` (`reported:<event_id>` or `platform:<audit event id>`), `actor_id`, `timestamp`, `outcome` and `record_hash`, plus the fields of its log type. With `enable_hash_chain_signing` off, `record_hash` is empty. A repeat answers `status` `already_ran` with `request_id` and `run_id` (null while the run is in progress).

**Errors**

| Code | Status | When | What to do |
|---|---|---|---|
| `INVALID_REQUEST_BODY` | 400 | No JSON object, a bad `delegateToken` or `request_id`, or a `log_types`, date or range that is invalid. | Fix the body. |
| `HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION` | 400 | `since` is older than `phi_access_log_retention_days`. | Use a later `since`. |
| `HIPAA_AUDIT_EXPORTER_EXPORT_NOT_APPROVED` | 403 | The request is unknown, not approved, expired, or its approved record differs from the proposal. | Wait for approval, or propose again. |
| `HIPAA_AUDIT_EXPORTER_MAX_RUNS_EXCEEDED` | 429 | The daily ceiling is reached. | Try the next UTC day, or raise the setting. |
| `HIPAA_AUDIT_EXPORTER_EXPORT_GENERATION_FAILED` | 500 | A rendering failed, or the platform bundle could not be fetched. | Run again. |
| `HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE` | 503 | `hipaa_export_requests` is missing or lacks a column, the platform refused the proposal or did not queue it, or the collection could not be read. | Create the collection with the six columns. |
| `HIPAA_AUDIT_EXPORTER_LEDGER_READ_FAILED` | 503 | The extension's own tables could not be read for the run. | Narrow the window; run again. |

A proposal older than 7 days expires and never runs. The extension cannot see a rejection, so a rejected proposal stays pending until it expires.

**Example**: `snippets/illustrative/propose-export.ts`, `run-approved-export.ts`; curl `snippets/illustrative/propose-export.sh`, `run-approved-export.sh`

### `GET /export/runs`

Handle method: `exportRuns.list`

Lists stored export runs, newest first, without records. Up to 200 rows.

**Output**: `rows` (each `run_id`, `log_types`, `since`, `until`, `format`, `record_count`, `root_hash`, `completed_at`) and `truncated`.

### `POST /hash-chain/verify`

Handle method: `hashChain.verify`

Recomputes the hash chain of a stored run and compares it with the stored root.

**Input**: `{ "run_id": string }`, required.

**Output** (`200`): `run_id`, `valid` (`true`), `broken_index` (`-1`).

**Errors**: `400 INVALID_REQUEST_BODY` (no `run_id`); `502 HIPAA_AUDIT_EXPORTER_HASH_CHAIN_INVALID` (the run is unknown, or a stored record no longer matches; the message names the record index).

**Example**: `snippets/illustrative/verify-hash-chain.ts`, curl `snippets/illustrative/verify-hash-chain.sh`

### `POST /baa/register`

Handle method: `baa.register`

Registers a business associate agreement. The operator's id is recorded as `registered_by`.

**Input**

| Field | Type | Required | Notes |
|---|---|---|---|
| `associate_name` | string | yes | 1 to 256 characters. |
| `effective_date`, `renewal_date` | string | yes | ISO 8601 date. `renewal_date` is not before `effective_date`. |

**Output** (`200`): `baa_id`, `associate_name`, `effective_date`, `renewal_date`, `status` (`active`), `registered_by`, `registered_at`.

**Errors**: `401 OPERATOR_REQUIRED` (no signed-in operator); `409 HIPAA_AUDIT_EXPORTER_BAA_ALREADY_REGISTERED` (an active agreement exists for that associate).

**Example**: `snippets/illustrative/register-baa.ts`, curl `snippets/illustrative/register-baa.sh`

### `GET /baa`

Handle method: `baa.list`

Lists agreements, soonest renewal first, up to 200. **Output**: `rows` (each `baa_id`, `associate_name`, `effective_date`, `renewal_date`, `status`) and `truncated`.

### `GET /breach-indicators`

Handle method: `breachIndicators.list`

Lists detected indicators, newest first, up to 200. **Output**: `rows` (each `indicator_id`, `pattern_type`, `severity`, `actor_id`, `detected_at`, `status`) and `truncated`.

### `GET /settings` and `PUT /settings`

Handle methods: `settings.read` and `settings.update`

`GET` returns the settings in force. `PUT` replaces the settings with the body; a setting not in the body returns to its default. Both answer the resolved settings (section 5). A value outside its range is replaced by the default, or by the nearest allowed value for a clamped range. `400 INVALID_REQUEST_BODY` when the body is not a JSON object.

**Example**: `snippets/illustrative/update-settings.ts`, curl `snippets/illustrative/update-settings.sh`

## 3. Tables

Nine tables of the extension in your project; only the extension reads and writes them.

| Table | Holds |
|---|---|
| `hipaa_phi_access_log` | PHI access events (live rows, `source` `reported` or `platform`) and each run's copy of the records, with `record_hash`. |
| `hipaa_disclosure_log` | Disclosure events (reported only) and run copies. |
| `hipaa_audit_export_runs` | One row per run: `run_id`, `request_id` (unique), `log_types`, `since`, `until`, `format`, `record_count`, `root_hash`, artifact references, `completed_at`. |
| `hipaa_export_proposals` | The extension's side of each request: `request_id`, `kind` (`scheduled` or `on_demand`), `status` (`proposed`, `running`, `ran`, `expired`), `run_id`, `pending_change_id`, the proposed log types, dates and format. |
| `hipaa_platform_bundles` | The platform-signed bundle of a run given a `delegateToken`, and its SHA-256. |
| `hipaa_breach_indicators` | `pattern_type`, `severity`, `actor_id`, the event ids, `detected_at`, `status` (`open`, `reviewed`, `dismissed`). |
| `hipaa_baa_registry` | Agreements: associate, dates, `status` (`active`, `expired`, `terminated`), who registered. |
| `hipaa_sync_state` | Where the platform sync resumes, per action. |
| `hipaa_settings` | The saved settings. |

The project collection `hipaa_export_requests` (columns `request_id`, `kind`, `log_types`, `since`, `until`, `format`) is yours, not the extension's. Its records are written by the platform when an approver approves a proposal.

## 4. Schedules

The extension declares no cron expression. Its background step does the following, in order, each time it runs:

1. Reads the project audit log (when `enable_platform_audit_sync` is on).
2. When `scheduled_export_enabled` is on: expires proposals older than 7 days, returns an interrupted run's claim after 6 hours, proposes one request per UTC day (`request_id` `sched-YYYY-MM-DD`, the last 24 hours, `scheduled_export_log_types`, `export_format`), and runs each scheduled request that has been approved, once, without a compliance-export token. A failure on this path is recorded in the step's result and does not stop the next two.
3. Scans the last 24 hours of PHI access events for breach indicators (when `enable_breach_indicator_scanning` is on).
4. Triggers the workflow `hipaa-audit-exporter.baa-renewal-alert` with `baa_id`, `associate_name` and `renewal_date` for each active agreement due within `baa_renewal_alert_days`.

## 5. Settings

Changed by `PUT /settings` or the Console **Settings** page, by `PROJECT_ADMIN`. A change applies to the next call.

| Setting | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `enable_breach_indicator_scanning` | boolean | `true` | | Run the breach scan. |
| `enable_hash_chain_signing` | boolean | `true` | | Chain exported records with SHA-256. A consistency check, not a platform signature. Off: `record_hash` is empty. |
| `enable_platform_audit_sync` | boolean | `true` | | Read the project audit log into the `platform` source. |
| `scheduled_export_enabled` | boolean | `false` | | Propose a daily export. It only queues a proposal. |
| `platform_sync_backfill_days` | integer | `30` | 1 to 399 | How far back the first sync reads. |
| `platform_sync_max_pages` | integer | `10` | 1 to 15 | Pages read per sync run. |
| `gap_match_window_seconds` | integer | `300` | 1 to 86,400 | Seconds either side that count as a match. |
| `phi_access_log_retention_days` | number | `2190` | above 0 | The oldest `since` an export or gap may use, and the oldest reported event accepted. No rows are deleted by it. |
| `export_format` | string | `both` | `csv`, `signed-pdf`, `both` | Format of the scheduled proposal. |
| `scheduled_export_log_types` | array of string | `phi_access`, `disclosure`, `breach_indicators` | the five log types | Log types of the scheduled proposal. |
| `max_export_runs_per_day` | number | `10` | above 0 | Runs a UTC day, counted in the running function; the count restarts at zero if it restarts. |
| `baa_renewal_alert_days` | number | `30` | above 0 | Days before renewal that trigger the alert. |
| `breach_indicator_severity_threshold` | string | `medium` | `low`, `medium`, `high` | Lowest severity kept. |

## 6. Events the extension writes

It writes no audit events; the platform records the actions. It triggers the workflow `hipaa-audit-exporter.baa-renewal-alert` (section 4).

## 7. Errors

| Code | Status | Meaning | Retry |
|---|---|---|---|
| `HIPAA_AUDIT_EXPORTER_PHI_FIELDS_NOT_CONFIGURED` | 412 | Enabling found no protected columns in the project. | After columns are protected. |
| `HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION` | 400 | The range starts before the retention window. | After a fix. |
| `HIPAA_AUDIT_EXPORTER_EXPORT_NOT_APPROVED` | 403 | The request is unknown, not approved, expired, or differs from the proposal. | After approval. |
| `HIPAA_AUDIT_EXPORTER_MAX_RUNS_EXCEEDED` | 429 | The daily ceiling is reached. | Next UTC day. |
| `HIPAA_AUDIT_EXPORTER_BAA_ALREADY_REGISTERED` | 409 | An active agreement exists for the associate. | No. |
| `HIPAA_AUDIT_EXPORTER_EXPORT_GENERATION_FAILED` | 500 | A rendering or the platform bundle failed. | Yes. |
| `HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE` | 503 | The request collection or the approval queue could not be used. | After a fix. |
| `HIPAA_AUDIT_EXPORTER_LEDGER_READ_FAILED` | 503 | The extension's own tables could not be read. | Yes. |
| `HIPAA_AUDIT_EXPORTER_HASH_CHAIN_INVALID` | 502 | The run is unknown or its chain does not verify. | No. |
| `INVALID_REQUEST_BODY` | 400 | The body or a query value is not valid for the call. | After a fix. |
| `INGEST_BODY_TOO_LARGE`, `INGEST_BATCH_TOO_LARGE` | 413 | More than 128 KiB, or more than 100 events. | After splitting. |
| `INGEST_RATE_LIMITED` | 429 | The ingest rate limit is used up. | After a wait. |
| `EXTENSION_NOT_ENABLED` | 409 | The extension is not enabled in this project. | After enabling. |
| `OPERATOR_REQUIRED` | 401 | No signed-in operator on a BAA registration. | After signing in. |
| `METHOD_NOT_ALLOWED` | 405 | The method is not served on the path. | No. |

The gateway answers `K9O_UNAUTHORIZED` and `K9O_FORBIDDEN` before a request reaches the extension.
