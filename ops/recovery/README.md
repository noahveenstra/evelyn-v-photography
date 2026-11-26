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

The archive contains three independently authenticated AES-256-GCM envelopes. Each has a fresh 12-byte nonce, ciphertext and 16-byte tag. Associated data binds format, checkpoint UUID and component. CMS and CRM have separate SQL dumps and keys. Media records contain bucket binding, key, original bytes, HTTP and custom metadata, and SHA-256. The portable export contains standard SQL for each database plus a JSON manifest pointing at binary files by SHA-256. Restrict the exported CRM SQL and its access separately. Database restore re-exports both bindings and compares SQL checksums. Object restore reads back and verifies every payload. The test uses identical object keys across three buckets and distinguishes their content and metadata after restore.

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

The CLI stops above 16 MiB per SQL dump, 16 MiB of combined object bytes, 256 objects across the three buckets, or a 32 MiB encrypted component. These limits bound accepted fixture archives. SQL export materializes one dump in memory. This format and cap are for small local fixtures. A successful run emits aggregate counts and bytes; failure exits nonzero with a redacted error. A supervisor should record exit status and time, alert on failure or missing daily completion, and report restore duration. Keep an older verified checkpoint when an attempt fails.

Before remote use, Evelyn must confirm account, R2 entitlement, independent encrypted destination, scoped writer and restore-reader roles, key custody/recovery, monitoring recipient and cost ceiling. Plan daily checkpoints with 7 daily and 4 weekly retention; proposed RPO 24h and RTO one working day require owner approval. Never expire the last verified recovery point. Remote scheduler, retention jobs, alert delivery and billing controls need independent authorization. Monitor account-wide D1 rows and bytes, Worker invocations/CPU, R2 stored GB and operations including backups, unique image transforms, mail sends/retries and backup destination charges. Proposed warnings at 80% of the owner budget, freeze optional processing at the cap. See [the operations audit](https://linear.app/noahs-personal/issue/EVP-23#comment-239ae7b2-c6a1-403d-9b9c-0bec843eaf1d) for allowances and owner gates.

After C/D/E integrate, run migrations on clean and upgraded fixtures, pause writes, restore both databases and three buckets into fresh isolated resources, validate page/asset references, draft and publication history, withdrawn approvals and client grants. Exercise outbox replay with fake mail, and test key recovery, alert delivery, rollback and measured recovery time. This local smoke test covers only the foundation data contract.
