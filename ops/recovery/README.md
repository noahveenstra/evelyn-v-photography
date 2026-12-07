# EVP-23 • Local backup, restore and export

Use Node 24 and the lockfile (`npm ci`). The CLI uses the Phase B local Wrangler config and runs offline against operator-controlled synthetic state. It has no HTTP route, scheduled trigger or remote mode. The CMS admin guard governs web requests. Local recovery requires filesystem and key access through the operator account.

Stop the local Worker, uploads, migrations, garbage collection and outbox consumers for the entire backup. Each D1 dump is internally consistent, but there is no cross-binding transaction. Use a distinct immutable output directory per run on a private volume outside the repo. Restore and export into new directories on an encrypted filesystem. A COMPLETE file marks success. A killed process can leave incomplete output, including plaintext during restore or export. Quarantine it, retry at a fresh path and remove the incomplete directory after checking its identity.

Set EVP_CONTENT_KEY and EVP_CRM_KEY to **different** random 32-byte keys encoded as 64 hex digits through your private process environment. Do not place keys in command arguments, Git, archive directories or logs. Capture the corresponding key versions in the owner's separate recovery inventory. The integration test generates ephemeral keys automatically.

From the repository root, use the following command shapes, substituting private local paths. The source state directory is the parent of Wrangler's v3 directory.

```sh
node ops/recovery/local.mjs backup /private/local-state /private/checkpoint-001
node ops/recovery/local.mjs restore /private/checkpoint-001 /private/recovered-state
node ops/recovery/local.mjs export /private/checkpoint-001 /private/portable-export
node --test ops/recovery/local.test.mjs
```

The current version 2 archive has separate CMS and CRM AES-256-GCM SQL envelopes, one authenticated metadata manifest, and a directory of independently authenticated media chunks. Content and CRM use different keys. Each chunk uses a fresh nonce and associated data binding format, checkpoint, bucket/object index and part number. The manifest records bucket binding, key, byte length, SHA-256, and HTTP/custom metadata. Restores authenticate and hash every chunk of an object before writing it, then restore sequentially. Objects larger than 5 MiB use multipart writes in 5 MiB chunks, and the completed destination is read back in bounded ranges and hashed. Small objects use one write. The CLI restores into a newly created local state directory and refuses an existing target. Any handled failure removes only that newly created target. Version 1 checkpoints remain readable within their old limits.

The portable export contains separate plaintext SQL files, a JSON object manifest and one binary file per object hash. Keep this destination private, especially its CRM SQL. Restore removes temporary SQL files after import and verification. Each invocation bounds a single buffered media chunk to 5 MiB, each object to 32 MiB, total media bytes to 96 MiB, and object count to 256 across all three bindings. SQL dumps are capped at 16 MiB each. Manifest metadata is capped at 32 MiB. This allows a 32 MiB original plus private staging and derivative variants within the total media cap. The encrypted media data is chunked, so a maximum original is not materialized into a single in-memory JSON or Base64 payload. Total output is bounded by the media cap plus Base64 and per-chunk encryption overhead, the two SQL caps, and the manifest cap.

The limits are local safety bounds, not a statement about an actual portfolio. If the object count, bytes or component caps are exceeded, the CLI exits nonzero and deletes its newly created incomplete destination. It never overwrites a prior checkpoint. Keep verified checkpoints at separate immutable paths. Stop local writes, uploads, migrations, garbage collection and outbox consumers during backup. D1 and R2 cannot share one transaction; object ETags must remain stable across ranged reads or the backup fails. A successful run emits aggregate counts and bytes. A supervisor should record exit status and time, alert on failure or a missing daily completion, and report restore duration. Process termination can leave an incomplete directory or an uncommitted local multipart upload in that incomplete destination. Quarantine it and retry at a new path. Never restore into an existing state directory.

## Resource manifest and operating limits

The authoritative manifest is [the Phase B Wrangler config](../../api/wrangler.json). The integrated preview mapping for foundation, media and recovery is:

| Binding | Isolated preview resource |
| --- | --- |
| CMS_DB | evp-preview-cms |
| CRM_DB | evp-preview-crm |
| ORIGINALS | evp-preview-originals |
| STAGING | evp-preview-staging |
| DERIVATIVES | evp-preview-derivatives |

All three buckets remain private. Local D1 and R2 use local bindings only. Config names do not demonstrate entitlement, provisioning or account ownership.

The current archive limits are 16 MiB per SQL dump, 32 MiB per media object, 96 MiB total media bytes, 256 objects across the three buckets, and 32 MiB per encrypted component. SQL export materializes one dump in memory. These are local fixture bounds, not a statement about portfolio contents. A successful run emits aggregate counts and bytes; failure exits nonzero with a redacted error. The local tests cover a maximum-size original plus separate staging and derivative payloads, exact restoration of 256 small objects, and refusal of object 257 while preserving the previous checkpoint. A supervisor should record exit status and time, alert on failure or missing daily completion, and report restore duration. Keep an older verified checkpoint when an attempt fails.

Before remote use, Evelyn must confirm account, R2 entitlement, independent encrypted destination, scoped writer and restore-reader roles, key custody/recovery, monitoring recipient and cost ceiling. Plan daily checkpoints with 7 daily and 4 weekly retention; proposed RPO 24h and RTO one working day require owner approval. Never expire the last verified recovery point. Remote scheduler, retention jobs, alert delivery and billing controls need independent authorization. Monitor account-wide D1 rows and bytes, Worker invocations/CPU, R2 stored GB and operations including backups, unique image transforms, mail sends/retries and backup destination charges. Proposed warnings at 80% of the owner budget, freeze optional processing at the cap. See [the operations audit](https://linear.app/noahs-personal/issue/EVP-23#comment-239ae7b2-c6a1-403d-9b9c-0bec843eaf1d) for allowances and owner gates.

The integrated test now runs synthetic C/D/E records through normal application routes, pauses writers, backs up both databases and all three buckets, and restores into fresh local bindings. It verifies a 32 MiB, 24 MP original plus its 1,600 × 267 working copy and 320/1,280 derivatives; original and working checksums, original metadata, private-bucket placements, two published content versions, draft history, approval references, scoped CRM questionnaire grants, missing/revoked access, outbox idempotency and approval withdrawal cleanup. After a verified checkpoint, a synthetic 32 MiB plus one byte object is rejected; the incomplete attempt is removed, the checkpoint bytes stay unchanged, and the checkpoint restores. The hosted CI runs this same synthetic fixture. This does not verify an Evelyn-owned recovery key, remote independent destination, provider account/R2 entitlement, external alert delivery, or a remote restore drill; those owner-controlled steps remain required before remote use.

## Hosted backup and restore rehearsal (EVP-67)

The production backup workflow packages both D1 databases and all three media buckets. It records object keys, lengths, SHA-256 digests, and HTTP and custom metadata. It checks that object ETags, bucket listings and SQL dumps stay stable during capture. Quiet periods make that check more likely to succeed. D1 and R2 still have no shared transaction. The workflow uploads only an authenticated AES-256-GCM archive.

Once the owner approves the independent destination, create the GitHub `production-backup` environment. Provide `CLOUDFLARE_ACCOUNT_ID` as a variable and the following environment secrets. Give the backup identity only the access needed to read the named databases and buckets.

- `CLOUDFLARE_BACKUP_TOKEN` for D1 exports.
- `R2_BACKUP_ACCESS_KEY_ID` and `R2_BACKUP_SECRET_ACCESS_KEY` for S3 reads on the three production buckets.
- `BACKUP_ARCHIVE_KEY` as a separate random 32-byte value in hex. Evelyn keeps the recovery copy in her password manager.

Set `EVP_BACKUPS_ENABLED=true` in repository variables to enable the workflow. Dispatch `Production backup` once and verify its encrypted artifact before relying on the schedule. The daily copy expires after 7 days and the Sunday copy after 28 days. Retain a verified recovery point under the owner's separate recovery policy if a run fails. The job runs each day at 2:09 a.m. Arizona time. Review [backup runs](https://github.com/noahveenstra/evelyn-v-photography/actions/workflows/backup.yml) for a missing or failed checkpoint.

For a local rehearsal from a downloaded artifact, work on an encrypted private volume. Set `DEPLOY_BACKUP_KEY` in the process environment to the backup archive key.

```sh
node ops/deploy/checkpoint.mjs decrypt evp-production-checkpoint.enc snapshot.tar.gz archive
mkdir -m 700 verified
tar -xzf snapshot.tar.gz --no-same-owner --no-same-permissions -C verified
python3 ops/recovery/hosted.py verify verified
node ops/recovery/restore-local.mjs verified /private/evp-fresh-state
```

The rehearsal opens the restored database schemas and compares every object's checksum. For the hosted drill, use a synthetic checkpoint and new preview-only D1 databases and R2 buckets. Compare row counts, object counts and checksums, then verify sign-in, draft and published content, media, and a scoped questionnaire. Never import production client data into the shared preview. Record the completion time against the approved recovery objective and protect the downloaded plaintext export and restored state under the owner’s storage policy.
