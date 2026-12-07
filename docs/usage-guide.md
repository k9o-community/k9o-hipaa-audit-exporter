# HIPAA Audit Exporter usage guide

Tasks, in the order you do them. The calls are in the [API reference](api-reference.md); the placeholders are in the [README](README.md#8-placeholders). The calls need the `PROJECT_ADMIN` role. A handle method sends one request to the extension's declared route, with the caller's credential, and the gateway admits operator sessions only.

| Placeholder | Meaning |
|---|---|
| `<event-id>` | Your id for one event, 1 to 128 characters of letters, digits and `_ . : -`. The same id is the same event. |
| `<actor-id>`, `<record-id>` | Identifiers of the person and the record, same characters. Never a name or a PHI value. |
| `<request-id>` | The `request_id` a proposal answered with. |
| `<run-id>` | The `run_id` of an export run. |
| `<since-iso-8601>`, `<until-iso-8601>`, `<occurred-at-iso-8601>` | ISO 8601 times such as `2026-05-01T00:00:00Z`. |
| `<associate-name>` | The business associate's name. |

## Contents

1. [Report PHI access events](#1-report-phi-access-events)
2. [Read platform events and see the gap](#2-read-platform-events-and-see-the-gap)
3. [Export with approval](#3-export-with-approval)
4. [Verify an export run](#4-verify-an-export-run)
5. [Register a business associate agreement](#5-register-a-business-associate-agreement)
6. [Change settings and turn on the daily export](#6-change-settings-and-turn-on-the-daily-export)
7. [Review breach indicators and past runs](#7-review-breach-indicators-and-past-runs)

## 1. Report PHI access events

**Goal**: store access events from your application, each labelled as reported.

**Before you start**: the extension is enabled in the project.

1. Send `POST /ingest/phi-access` with up to 100 events. Each needs `event_id`, `occurred_at` (with a time zone), `actor_id`, `phi_field` (a field name, never a value), `action` (`read`, `create`, `update`, `delete`, `export`, `print` or `search`) and `resource_id`.

`snippets/illustrative/report-access-events.ts`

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
  // Report PHI access events from your application. Field names and record identifiers only, never PHI values.
  const report = await hipaa.phiAccess.ingest({
    body: {
      events: [
        {
          event_id: "<event-id>",
          occurred_at: new Date().toISOString(),
          actor_id: "<actor-id>",
          phi_field: "patients.diagnosis",
          action: "read",
          resource_id: "<record-id>",
          outcome: "success",
        },
      ],
    },
  });
  // A rejected event is not stored. Check `rejected` on every result.
  console.log(report.accepted, report.duplicates, report.rejected);
} catch (error) {
  // INGEST_BODY_TOO_LARGE or INGEST_BATCH_TOO_LARGE: send fewer events.
  // INGEST_RATE_LIMITED: wait and send again.
  console.log(`HIPAA audit call refused: ${error instanceof Error ? error.message : error}`);
}
```

`snippets/illustrative/report-access-events.sh`

```sh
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
```

Disclosures go to `POST /ingest/disclosure` with `phi_category`, `recipient_class` and `disclosure_basis`.

**Check**: `accepted` counts the new events. Sending the same `event_id` again counts in `duplicates` and leaves the first event as it was. `rejected` lists each refused event by `index` and `reason`.

**When it goes wrong**: `rejected` with `secret_shaped_field`, `secret_shaped_value` or `phi_shaped_value` (the event looks like it holds a secret or PHI: send an identifier instead); `occurred_at_in_the_future` (more than 5 minutes ahead); `429 INGEST_RATE_LIMITED`.

**Next**: task 2.

## 2. Read platform events and see the gap

**Goal**: pull protected-column reveals from the project audit log and list the ones your reported events do not account for.

**Before you start**: `enable_platform_audit_sync` is on (the default) and the extension can read the project audit log.

1. Send `POST /sync` (`snippets/illustrative/run-platform-sync.ts`, curl `snippets/illustrative/run-platform-sync.sh`). The first run reads back `platform_sync_backfill_days` (30), at most `platform_sync_max_pages` (10) pages per run. A `partial` result continues on the next run.
2. Send `GET /gap?since=<since-iso-8601>&until=<until-iso-8601>` (`snippets/illustrative/get-gap.ts`, curl `snippets/illustrative/get-gap.sh`).

**Check**: the sync answer has `status` `completed` and `stored` counts. The gap answer lists `platform_events`, `matched`, `unmatched` and each unmatched event. A platform event matches a reported event with the same `phi_field` and `actor_id` within 300 seconds (`gap_match_window_seconds`); your reported `actor_id` must be the platform's actor id. No gap is defined for disclosures.

**When it goes wrong**: sync `status` `error` with an `actions[].error` (the platform refused the read); `400 HIPAA_AUDIT_EXPORTER_RANGE_EXCEEDS_RETENTION`.

**Next**: task 3.

## 3. Export with approval

**Goal**: produce an export that a second admin has approved.

**Before you start**: the project collection `hipaa_export_requests` exists with the text columns `request_id`, `kind`, `log_types`, `since`, `until` and `format`, and write access to it is limited to the people who approve exports.

1. Propose: `POST /export/run` with `log_types`, `since`, `until` and `format` (`snippets/illustrative/propose-export.ts`, curl `snippets/illustrative/propose-export.sh`). Keep the `request_id` from the answer.
2. Ask a second admin to approve the proposal in the platform's approval queue, using the `pending_change_id`.
3. Run it: `POST /export/run` with `{ "request_id": "<request-id>" }` (`snippets/illustrative/run-approved-export.ts`, curl `snippets/illustrative/run-approved-export.sh`). Add `delegateToken` (a compliance-export token) to also store the platform-signed bundle.

**Check**: the run answers `status` `ran` with `run_id`, `record_count`, `root_hash`, `source_counts` (reported and platform per log type), `gap`, `records` and `log_types_without_source`. `GET /export/runs` lists it. A second call with the same `request_id` answers `already_ran` and exports nothing more.

**When it goes wrong**: `403 HIPAA_AUDIT_EXPORTER_EXPORT_NOT_APPROVED` (not approved yet, expired after 7 days, or the approved record differs from the proposal); `429 HIPAA_AUDIT_EXPORTER_MAX_RUNS_EXCEEDED` (the daily ceiling); `503 HIPAA_AUDIT_EXPORTER_EXPORT_REQUEST_UNAVAILABLE`.

**Next**: task 4.

## 4. Verify an export run

**Goal**: confirm the stored records of a run still match its hash chain.

1. Send `POST /hash-chain/verify` with `{ "run_id": "<run-id>" }` (`snippets/illustrative/verify-hash-chain.ts`, curl `snippets/illustrative/verify-hash-chain.sh`).

**Check**: `200` with `valid` `true` and `broken_index` `-1`.

**When it goes wrong**: `502 HIPAA_AUDIT_EXPORTER_HASH_CHAIN_INVALID`: the run id is unknown or a stored record no longer matches its hash. The chain is computed by this extension; it shows the stored records were not changed after the run, and does not by itself show who changed them.

**Next**: task 5.

## 5. Register a business associate agreement

**Goal**: record an agreement and its renewal date.

1. Send `POST /baa/register` with `associate_name` (1 to 256 characters), `effective_date` and `renewal_date` (`snippets/illustrative/register-baa.ts`, curl `snippets/illustrative/register-baa.sh`). The renewal date must not precede the effective date.
2. List agreements, soonest renewal first, with `GET /baa`.

**Check**: `200` with a `baa_id` and `status` `active`; the operator who registered it is recorded.

**When it goes wrong**: `409 HIPAA_AUDIT_EXPORTER_BAA_ALREADY_REGISTERED` (an active agreement exists for that associate).

**Next**: task 6.

## 6. Change settings and turn on the daily export

**Goal**: turn on a daily proposed export and change a setting.

1. Read the settings with `GET /settings`.
2. Send them all back with the change in `PUT /settings`, which replaces the settings with the body (`snippets/illustrative/update-settings.ts`, curl `snippets/illustrative/update-settings.sh`). Or use the Console **Settings** page.

**Check**: the answer shows each setting in force. With `scheduled_export_enabled` on, the daily step proposes one request a UTC day (`request_id` `sched-<date>`) over the last 24 hours and `scheduled_export_log_types`. A second admin approves it, then it runs once, without a compliance-export token, so its run carries the hash chain only.

**When it goes wrong**: a value outside its range is replaced by the default or the nearest allowed value; read the answer to see what is in force.

**Next**: task 7.

## 7. Review breach indicators and past runs

**Goal**: see detected patterns and earlier exports.

1. `GET /breach-indicators` lists indicators, newest first: `bulk_phi_reads` (50 or more reads by one actor in the window), `after_hours_access` (before 07:00 or from 20:00 UTC), `failed_then_succeeded` and `unusual_read_velocity` (20 or more reads a minute). `breach_indicator_severity_threshold` sets the lowest severity kept.
2. `GET /export/runs` lists runs, newest first.

**Check**: each list returns `rows` and `truncated` (`true` when more than 200 exist).

## More operations

| Operation | Route | Platform SDK | curl |
|---|---|---|---|
| `disclosures.ingest` | `POST /ingest/disclosure` | [SDK](snippets/illustrative/disclosures-ingest.ts) | [curl](snippets/illustrative/disclosures-ingest.sh) |
| `sync.status` | `GET /sync/status` | [SDK](snippets/illustrative/sync-status.ts) | [curl](snippets/illustrative/sync-status.sh) |
| `breachIndicators.list` | `GET /breach-indicators` | [SDK](snippets/illustrative/breach-indicators-list.ts) | [curl](snippets/illustrative/breach-indicators-list.sh) |
| `baa.list` | `GET /baa` | [SDK](snippets/illustrative/baa-list.ts) | [curl](snippets/illustrative/baa-list.sh) |
| `exportRuns.list` | `GET /export/runs` | [SDK](snippets/illustrative/export-runs-list.ts) | [curl](snippets/illustrative/export-runs-list.sh) |
