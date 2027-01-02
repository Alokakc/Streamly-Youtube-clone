# Incident log

Every problem that broke the site, blocked a deploy or failed a pipeline, from
the first deploy onwards: what happened, how it was found, what was tried, the
fix, and how the fix was proven. New incidents are added at the bottom, and to
the index, as soon as they are fixed and verified.

**Severity**

| Level | Meaning |
|---|---|
| **SEV-1** | Users affected: the site or the API was down or broken |
| **SEV-2** | A deploy or pipeline was blocked, or a security issue, but users were not affected |
| **SEV-3** | Tooling, noise or the operator's own machine; nothing deployed was affected |

Times are UTC (Jenkins and AWS log in UTC; India is UTC+5:30).

## Index

| ID | Date | Sev | Title | Root cause in one line | Fix |
|---|---|---|---|---|---|
| [INC-001](#inc-001-security-scan-turned-the-build-yellow) | 2026-12-19 | 3 | Security scan turned the build yellow | Checkov findings published as a test report counted as failed tests | `junit skipMarkingBuildUnstable` |
| [INC-002](#inc-002-platform-plan-ran-before-foundation-existed) | 2026-12-19 | 3 | Platform plan ran before foundation existed | Stacks applied in the wrong order | None needed: documented apply order |
| [INC-003](#inc-003-security-gate-22-critical-npm-vulnerabilities) | 2026-12-19 | 2 | Security gate: 22 critical npm vulnerabilities | 2-year-old dependencies | Upgrades (bcrypt 6, mongoose 9), gate kept |
| [INC-004](#inc-004-ansible-failed-inside-packer-missing-folder) | 2026-12-19 | 2 | Ansible failed inside Packer | Wrote into a folder Ubuntu 24.04 doesn't ship | Create the folder first |
| [INC-005](#inc-005-first-auto-scaling-group-couldnt-use-its-service-role) | 2026-12-19 | 2 | First Auto Scaling group couldn't use its service role | IAM propagation race on the account's first ASG | Re-run apply |
| [INC-006](#inc-006-api-down-502-database-allowlist-not-in-effect) | 2026-12-19 | **1** | API down (502): database allowlist not in effect | Atlas didn't apply the NAT IP entry | Entry re-created, server replaced |
| [INC-007](#inc-007-frontend-build-failed-on-linux) | 2026-12-19 | 2 | Frontend build failed on Linux | Lockfile made on Windows lacked Linux binaries | Lockfile regenerated, tested in the CI image |
| [INC-008](#inc-008-firebase-key-printed-in-the-build-log) | 2026-12-19 | 2 | Firebase key printed in the build log | Jenkins echoes every shell command | `set +x` around the secret |
| [INC-009](#inc-009-dns-validation-records-known-only-after-apply) | 2026-12-25 | 3 | DNS validation records "known only after apply" | `for_each` keyed by values Terraform can't know at plan time | Static keys |
| [INC-010](#inc-010-cloudfront-apply-failed-inconsistent-final-plan) | 2026-12-25 | 2 | CloudFront apply failed: "inconsistent final plan" | `depends_on` on a module deferred its data sources | Dependency through an input value |
| [INC-011](#inc-011-site-not-resolving-after-a-rebuild) | 2026-12-26 | 3 | Site "not responding" after a rebuild | The user's router cached "this name doesn't exist" | Wait / other DNS; nothing in AWS |
| [INC-012](#inc-012-laptop-cli-got-authfailure-from-ec2-only) | 2026-12-31 | 3 | Laptop CLI got AuthFailure from EC2 only | Stale `aws login` session | `aws login` again |
| [INC-013](#inc-013-laptop-disk-full) | 2026-12-31 | 3 | Laptop disk full | Terraform provider caches (~800 MB per stack) | Caches removed, space freed |
| [INC-014](#inc-014-database-parameter-rejected-by-postgresql-18) | 2026-12-31 | 2 | Database parameter rejected by PostgreSQL 18 | PG18 changed `log_connections` from on/off to a list | `"all"` |
| [INC-015](#inc-015-lambda-reserved-concurrency-rejected) | 2026-12-31 | 2 | Lambda reserved concurrency rejected | New accounts have a 10-execution limit, AWS keeps 10 free | No reserved concurrency |
| [INC-016](#inc-016-plans-always-showed-the-lambda-as-changed) | 2026-12-31 | 3 | Plans always showed the Lambda as changed | Zip file modes differ between Windows and Linux | `output_file_mode = "0644"` |
| [INC-017](#inc-017-api-down-502-migrations-rejected-the-database-certificate) | 2026-12-31 | **1** | API down (502): migrations rejected the database certificate | Prisma's migration engine reads only the 1st of 114 CAs | Hand it only the server's own CA |
| [INC-018](#inc-018-rolling-deploy-rejected-by-aws) | 2026-12-31 | 2 | Rolling deploy rejected by AWS | AutoRollback unsupported with SSM-parameter AMIs | Removed; cancel on failure |
| [INC-019](#inc-019-new-image-never-started-rollout-looped-for-40-minutes) | 2027-01-02 | 2 | New image never started; rollout looped for 40 minutes | systemd opens `StandardOutput=append:` before creating `LogsDirectory=` | Folder created in the image; fail fast; SSM restored on failure |
| [INC-020](#inc-020-api-down-25-min-cancelling-the-refresh-removed-the-healthy-servers) | 2027-01-02 | **1** | API down (2.5 min): cancelling the refresh removed the healthy servers | Default termination policy removed the old servers, not the new broken ones | `NewestInstance` termination policy |
| [INC-021](#inc-021-rollout-crashed-pipeline-role-missing-a-permission) | 2027-01-02 | 2 | Rollout crashed: pipeline role missing a permission | The fail-fast check (INC-019) was tested with admin credentials, not the pipeline's role | Permission added; check can't abort the rollout |

Open problems are listed [at the end](#open-problems).

---

## INC-001: Security scan turned the build yellow
- **Where:** `streamly-infra` #1 (foundation plan). **Impact:** none; the plan itself succeeded.
- **Symptom:** build result **UNSTABLE** (yellow) instead of SUCCESS.
- **Debug:** UNSTABLE is only set by a test report, and the only test report in that pipeline is Checkov's JUnit output. Its 43 findings, all reviewed and accepted trade-offs, were counted as failed tests.
- **Fix:** `junit skipMarkingBuildUnstable: true`. The findings stay visible in the build's Tests tab, and the accepted ones are justified in ARCHITECTURE.md §9.
- **Lesson:** a check that only reports must not change the build colour, or people learn to ignore yellow and red builds.

## INC-002: Platform plan ran before foundation existed
- **Where:** `streamly-infra` #2 (platform plan). **Impact:** none.
- **Symptom:** `Unsupported attribute: nat_eip_allocation_id`.
- **Debug:** platform reads that output from foundation's remote state; foundation's code has it, but foundation had not been applied yet.
- **Fix:** no code change. This is the designed order (foundation → data → platform), now step 1 of the RUNBOOK. It also proved the dependency between stacks works.
- **Lesson:** stacks split by lifecycle need a documented apply order.

## INC-003: Security gate: 22 critical npm vulnerabilities
- **Where:** `streamly-backend` #1. **Impact:** image not built.
- **Symptom:** `npm audit --audit-level=critical` exited 1: 38 vulnerabilities (22 critical), in the AWS SDK, the MongoDB driver, and `tar` via bcrypt.
- **Debug:** listed each critical package, whether it was direct or transitive, and the first fixed version, marking the major-version jumps.
- **Fix:**
  - `npm audit fix` for in-range updates;
  - bcrypt 5 → 6 (same API);
  - mongoose 8 → 9, after reading its breaking changes and replacing `{new: true}` with `returnDocument: "after"`.
- **Verified:** against the real Atlas database before pushing (health, feeds, search, updates, auth); audit: **0 vulnerabilities**.
- **Lesson:** don't weaken the gate; fix the dependencies, and test major upgrades before shipping.

## INC-004: Ansible failed inside Packer (missing folder)
- **Where:** `streamly-backend` #2. **Impact:** image not built.
- **Symptom:** `Destination directory /etc/systemd/journald.conf.d does not exist`.
- **Debug:**
  - Searched the log for `fatal:`, which names the task and the path.
  - Checked every other file-writing task in all roles for the same assumption (none).
  - Confirmed Packer had removed its temporary instance, key and security group.
- **Fix:** a `file: state=directory` task before the copy; ansible-lint passed.
- **Lesson:** create the folders your config needs; don't assume the OS image has them.

## INC-005: First Auto Scaling group couldn't use its service role
- **Where:** `streamly-infra` #4 (first platform apply). **Impact:** apply failed after 52 of 54 resources.
- **Symptom:** `Access denied when attempting to assume role …/AWSServiceRoleForAutoScaling`.
- **Debug:** this was the account's first ASG, so AWS created the service-linked role on the spot. `aws iam get-role` showed it was created at **20:23:15**; the ASG call failed at **20:23:22**, before the new role had propagated.
- **Fix:** re-ran the apply (#5). Terraform had marked the ASG tainted and replaced only it (2 to add, 1 to destroy).
- **Lesson:** a failed apply isn't a disaster; state records what was built and a re-run continues. This race happens once per account.

## INC-006: API down (502): database allowlist not in effect
- **Where:** first full deploy. **Impact:** SEV-1. The site loaded, but every API call returned 502.
- **Symptom:** target `unhealthy`, reason `Target.FailedHealthChecks`.
- **How we traced it** (one layer at a time):
  1. Console log: the service stuck at "Starting…", never "Started".
  2. **CloudTrail:** the instance's `GetParametersByPath` and `Decrypt` succeeded, so IAM and secrets were fine.
  3. Trust policy, instance profile, IMDS settings: correct.
  4. Security group ALB → app on 5001: correct.
  5. The reason was `FailedHealthChecks` (no answer at all), not `ResponseCodeMismatch` (a 503), so the app wasn't listening.
  6. Code: `listen()` only runs after the database connects, which pointed at Atlas.
  7. CloudTrail's `sourceIPAddress`: the instance left AWS from the NAT IP `13.207.124.171`, as designed.
  8. **The decisive test:** a temporary `0.0.0.0/0` entry on Atlas made the server healthy within seconds.
- **Root cause:** the Atlas allowlist entry for the NAT IP existed but wasn't in effect.
- **Fix:** the entry was deleted and re-added, and the temporary entry removed. The server was replaced, so it had to make a fresh connection; it went healthy with only the NAT IP allowed.
- **Lesson:** rule causes out with evidence, layer by layer (IAM → network → app → external service), and finish with one clean either/or test.

## INC-007: Frontend build failed on Linux
- **Where:** `streamly-frontend` #1. **Impact:** frontend not deployed.
- **Symptom:** `@swc/core: Failed to load native binding`.
- **Debug:** counted the platform-specific packages in `package-lock.json` now and before the audit fix. The Linux entries had **never** been there, so the audit fix wasn't to blame: the lockfile had been created on Windows (a known npm bug records only the current platform's optional binaries).
- **Fix:** removed `node_modules` and the lockfile and regenerated both.
- **Verified:** ran exactly what Jenkins runs (`npm ci`, lint, audit, build) **inside the Linux agent image** before pushing.
- **Lesson:** "works on my machine" isn't proof; test in the environment CI uses.

## INC-008: Firebase key printed in the build log
- **Where:** `streamly-frontend`, found while fixing INC-007. **Impact:** SEV-2 security. The key is public by design for web apps, but secrets in logs must never happen.
- **Cause:** Jenkins runs shell steps with `set -x`, which echoes every command with its values.
- **Fix:** `set +x` around the step that reads it; the log shows only its length.
- **Lesson:** review build logs for secrets after adding any credential to a pipeline.

## INC-009: DNS validation records "known only after apply"
- **Where:** Phase 1, foundation plan. **Impact:** plan failed; nothing changed.
- **Symptom:** `Invalid for_each argument … local.validation_records will be known only after apply`.
- **Cause:** the `for_each` map was keyed by the ACM validation record names, which AWS only generates when the certificate is created.
- **Fix:** key it by values known at plan time, `toset([var.domain_name, "origin.${var.domain_name}"])`, and look each record up with `one([...])`.
- **Lesson:** `for_each` keys must be known at plan time; only the values can be unknown.

## INC-010: CloudFront apply failed: "inconsistent final plan"
- **Where:** Phase 1, `streamly-infra` #10 (platform apply). **Impact:** apply stopped after 49 of 57 resources.
- **Symptom:** `Provider produced inconsistent final plan … module.cdn.aws_cloudfront_distribution.this … origin_request_policy_id: was null, but now cty.StringVal("b689b0a8-…")`.
- **Debug:** the value that "changed" came from a data source (an AWS managed cache policy) inside the CDN module. I had just added `depends_on = [aws_route53_record.origin]` to that module, and a module-level `depends_on` defers **every data source in the module** to apply time. Their values were unknown in the plan and appeared during the apply, which the provider reports as inconsistent.
- **Fix:** removed the module `depends_on`. The dependency now comes through an input value (`origin_domain_name = trimsuffix(aws_route53_record.origin.fqdn, ".")`), so Terraform still creates the record first. #11 added the remaining 8 resources.
- **Lesson:** never put `depends_on` on a module that contains data sources; pass a value instead.

## INC-011: Site not resolving after a rebuild
- **Where:** after a platform rebuild. **Impact:** SEV-3; only the user's own network.
- **Symptom:** "streamlyhub.click is not responding" even though the pipeline had succeeded.
- **Debug:** the records existed in Route 53 and public resolvers answered; the user's router returned no address.
- **Cause:** while the platform was down, the A record didn't exist. The router (or the ISP's DNS) looked it up, got "no such record", and **cached that negative answer**.
- **Fix:** nothing in AWS. Use mobile data or another DNS server, or wait for the cache to expire.
- **Follow-up (backlog):** keep a placeholder record while the platform is down to avoid negative caching.

## INC-012: Laptop CLI got AuthFailure from EC2 only
- **Where:** the operator's laptop during Phase 2. **Impact:** SEV-3; Jenkins was unaffected.
- **Symptom:** `AuthFailure … DescribeInstances: AWS was not able to validate the provided access credentials`, while STS and RDS calls worked.
- **Ruled out:**
  - Account status: PAID/ACTIVE, credits left.
  - Quarantine policies or leaked keys: none.
  - The Jenkins role: EC2 calls worked fine there.
  - The laptop clock: compared with the EC2 endpoint's `Date` header.
- **Fix:** `aws login` again. A browser console sign-in alone didn't refresh the CLI session.

## INC-013: Laptop disk full
- **Impact:** SEV-3; Terraform couldn't download providers (only 1.6 GB free).
- **Cause:** each stack's `.terraform/providers` holds about 800 MB.
- **Fix:** removed the bootstrap and ci provider caches (re-downloaded by `terraform init` when needed; the state files stay). The user freed more space afterwards.

## INC-014: Database parameter rejected by PostgreSQL 18
- **Where:** `streamly-infra` #20 (data apply). **Impact:** apply failed; the database was not configured.
- **Symptom:** `InvalidParameterValue: Invalid parameter value: 1 for: log_connections allowed values are: receipt, authentication, authorization, setup_durations, all`.
- **Cause:** PostgreSQL 18 turned `log_connections` from on/off into a list of stages.
- **Debug:** `aws rds describe-engine-default-parameters --db-parameter-group-family postgres18` to read the allowed values and apply type of every parameter we set.
- **Fix:** `value = "all"`. The parameter group also got `name_prefix`, since `create_before_destroy` needs the replacement to have a different name (PR #2).
- **Lesson:** check parameter types against the exact engine family before a major version upgrade.

## INC-015: Lambda reserved concurrency rejected
- **Where:** `streamly-infra` #21 (data apply). **Impact:** apply failed; the auto-stop Lambda was marked tainted.
- **Symptom:** `Specified ReservedConcurrentExecutions for function decreases account's UnreservedConcurrentExecution below its minimum value of [10]`.
- **Debug:** `aws lambda get-account-settings` showed an account limit of **10** concurrent executions. New accounts start low, and AWS always keeps 10 unreserved, so reserving even 1 was impossible.
- **Fix:** removed reserved concurrency (the function is triggered by rare events anyway). Also set `rds.force_ssl` to `apply_method = "pending-reboot"`, which stopped a perpetual diff (PR #3).

## INC-016: Plans always showed the Lambda as changed
- **Impact:** SEV-3; noise. Every plan from the laptop showed a Lambda update.
- **Cause:** `archive_file` records file permission bits, which differ between a Windows and a Linux checkout, so the zip hash differed.
- **Fix:** `output_file_mode = "0644"`. Verified the same hash from Windows and from Linux (PR #4).
- **Lesson:** a plan that always shows a change hides real changes; fix the noise.

---

## INC-017: API down (502): migrations rejected the database certificate
**SEV-1.** The first deploy of the PostgreSQL version (Phase 3). The site loaded, but every API call returned 502 for about 30 minutes, until the fixed image replaced the servers.

### Trigger
`streamly-release` #4, the first deploy where the servers talk to RDS PostgreSQL: backend #4 (tests 15/15, AMI `ami-07198b390b390d12a`), then platform apply #25 (44 resources) and frontend #4. **All green.** The backend pipeline's smoke test only runs after a rollout to a running platform, and the platform apply (`streamly-infra`) has no health check at all, so the release reported success while the API was down.

### Symptoms
- Live end-to-end test: the first call got an HTML page instead of JSON.
- `/` → 200 (served by S3); `/api/health` → **502 from `awselb`**.
- Both targets `unhealthy`, reason `Target.FailedHealthChecks`. Database `available`.

### How it was traced
| # | Check | Evidence | Conclusion |
|---|---|---|---|
| 1 | `curl` each layer, reading `server` / `x-cache` headers | `/` from AmazonS3; `/api/*` 502 from awselb | CloudFront and frontend fine; no working server behind the ALB |
| 2 | `aws elbv2 describe-target-health` | Both `FailedHealthChecks` | Instances up, nothing answering on 5001 |
| 3 | `aws ec2 get-console-output` | `streamly-api.service` starting, nothing after | Boot fine; the app log isn't on the console (dead end) |
| 4 | **CloudTrail** `GetParametersByPath`, `GetSecretValue`, `Decrypt` | All OK, **repeated every few seconds** by both instances | Config and password fine; the app is **crash-looping** (it re-fetches config on every start) |
| 5 | **RDS log** in CloudWatch (`/aws/rds/instance/streamly-dev/postgresql`) | `connection received: host=10.20.10.51` then `could not accept SSL connection: BAD_PACKET_LENGTH`, every few seconds | Network, security groups, port fine; failure is in the **TLS handshake**, before authentication |
| 6 | SSM Run Command → `journalctl` | `AccessDenied` (see open problems) | Dead end; prove the theory another way |
| 7 | "What's different from my Phase 3 TLS test?" | The test bundle held **1** CA; the RDS bundle holds many | Hypothesis: the migration tool treats a bundle differently |
| 8 | **Local reproduction:** PostgreSQL with TLS, a 2-CA bundle with the right CA **second** | Migrations: `P1011 … certificate verify failed (unable to get local issuer certificate)`. App pool: OK | **Confirmed:** the migration engine reads only the first certificate |
| 9 | The real bundle + `aws rds describe-db-instances` | 114 certificates, #1 = `sa-east-1 Root CA RSA2048 G1`; the DB uses `rds-ca-rsa2048-g1` = **#29** | Full explanation |

### Root cause
At startup the server runs `prisma migrate deploy` before it listens. That engine reads **only the first certificate** of the file given as `sslcert`. The RDS global bundle holds 114 CAs (38 regions × 3 key types), and the first is São Paulo's. So every migration attempt rejected our real Mumbai database. The server exited before `listen()`, systemd restarted it, and this looped forever. The app's own connection pool (node-postgres) reads the whole bundle and was never the problem.

**Why testing missed it:** the Phase 3 TLS test used a one-CA bundle, where "first" and "right" are the same certificate.

### Fix (PR #6)
`server/db/server-ca.js` runs once at startup:
1. Connect like a PostgreSQL client (SSLRequest, then TLS).
2. Verify the server against the **full** bundle, hostname included.
3. Write the **root of the verified chain** to a temporary file.

`migrate.js` passes that file to the engine as `DB_SSL_CA_MIGRATE`. Nothing is pinned, so an RDS CA rotation keeps working, and verification is as strict as before.

### Verification
- **Local:** TLS PostgreSQL with the real 114-CA bundle and the test CA inserted at #29, like RDS:

  | Case | Result |
  |---|---|
  | Right server | Migrations and app OK |
  | Wrong hostname | Refused: "does not match certificate's altnames" |
  | CA missing from the bundle | Refused: "unable to verify" |
  | No TLS (laptop/CI path) | OK |
  | API suite | 15/15 |

- **Production:** the fixed AMI `ami-0db8b9ee99a7ea4fc` came up healthy:
  - `/api/health` → `{"status":"ok","db":true}`;
  - live end-to-end test **20/20**;
  - the RDS log shows `connection authorized: user=streamly_admin database=streamly SSL enabled (protocol=TLSv1.3, …)` from the private subnets;
  - the `DatabaseConnections` metric went from 0 to 3.

### How production recovered
The pipeline's rollout failed (INC-018), but the Auto Scaling group (`health_check_type = "ELB"`) replaced the failing instances on its own. New instances resolve their AMI from SSM at launch, and the backend build had already published the fixed image there.

### Lessons and follow-ups
- Test with production-shaped inputs: the real CA bundle, not a minimal one.
- **Detection gap:** the release reported SUCCESS while the API was down. Run the smoke test after the platform apply too, so it fails the release (backlog).
- **Observability gap:** app logs were unreachable. Ship server logs to CloudWatch and fix Session Manager (backlog).
- Optional hardening: trust the Mumbai regional bundle (3 CAs) instead of the global one (backlog).

## INC-018: Rolling deploy rejected by AWS
- **Where:** `streamly-release` #5 → `streamly-backend` #5, rollout stage. **Impact:** SEV-2; the new image was built and published, but the pipeline couldn't replace the running servers.
- **Trigger:** the first time `rollout.sh` ever ran against a live platform. All earlier releases ran while the platform was down, so the rollout was skipped.
- **Symptom:** `ValidationError … StartInstanceRefresh: The AutoRollback parameter cannot be set to true when the DesiredConfiguration parameter is empty`.
- **Debug:**
  - Read the script's preferences (`"AutoRollback": true`) and the launch template, which uses `image_id = "resolve:ssm:…"`.
  - AWS documentation: auto rollback needs a desired configuration, and **can't** roll back a launch template whose AMI comes from an SSM parameter. So the setting could never have worked with our design.
- **Fix (PR #7):** removed `AutoRollback`. The safety net stays `MinHealthyPercentage = 100`: an old instance is terminated only once its replacement is healthy, so a bad image leaves the old ones serving. A failed or timed-out refresh is now cancelled, and `ROLLBACK_TO_AMI` on `streamly-backend` restores the previous image.
- **Verified:** `bash -n` and shellcheck passed. A live zero-downtime rollout test is still pending (open problems).
- **Lesson:** code paths that only run in certain states (here, "platform up during a release") need their own test before they're needed.

## INC-019: New image never started; rollout looped for 40 minutes
- **Where:** `streamly-release` #? → `streamly-backend`, rollout stage; the first image with Phase 6 monitoring (AMI `ami-0dbc68f3014321988`). **Impact:** SEV-2; **users were not affected**: the two old servers (`8a421b7`) served every request, as designed (`MinHealthyPercentage = 100`).
- **Trigger:** Phase 6 changed the service unit to write its log to a file: `LogsDirectory=streamly` + `StandardOutput=append:/var/log/streamly/api.log`.
- **Symptom (noticed by the operator in the EC2 console):** new servers started, passed the EC2 status checks (3/3), were terminated about 2 minutes later, and new ones took their place, again and again. The pipeline log said only "waiting for instances to warm up".

### Timeline (UTC)
| Time | Event |
|---|---|
| 10:29:48 | Instance refresh starts; 2 new servers launch from the new image |
| 10:33:54 | First new server terminated: "ELB system health check failure"; a replacement launches |
| 10:33-10:44 | Same every ~2 minutes: 6 health-check terminations by 10:44 |
| 10:42 | Cause reproduced locally; fix tested |
| 10:51 | SSM pointer restored to the good AMI by hand, refresh cancelled by hand, which caused INC-020 |
| ~11:10 | `rollout.sh` would only have given up here (40-minute deadline) |

### Debugging
| # | Check | Result | Conclusion |
|---|---|---|---|
| 1 | `curl https://streamlyhub.click/api/health` | 200, `version 8a421b7` (old) | Users fine; only the new servers are broken |
| 2 | Instance refresh status + scaling activities | "warming up"; terminations caused by "ELB system health check failure" | New servers never become healthy |
| 3 | CloudWatch Logs (new in Phase 6) | No streams at all | The release applies the platform (log permissions) **after** the image, so the new agent couldn't write yet. Dead end for now |
| 4 | `aws ec2 get-console-output` on a new server | `Failed to start streamly-api.service`; `Job … failed because the control process exited with error code` | The app never ran. "Control process" = `ExecStartPre`, which runs before the app |
| 5 | What changed in the unit? | Only the log file settings | Hypothesis: the log file can't be opened |
| 6 | **Local reproduction:** Ubuntu 24.04 container with systemd 255.4 (same as the servers), same unit settings | `Failed to set up standard output: No such file or directory`, `status=209/STDOUT`, same "control process" message | **Confirmed:** systemd opens the `append:` file before it creates the `LogsDirectory=` folder |
| 7 | Same container, folder created first (`install -d -o streamly /var/log/streamly`) | Starts; restarts work; the file fills | Fix works |
| 8 | SSM parameter history | `/streamly/dev/api/ami_id` already pointed at the broken image (published before the rollout) | A second problem: any new server (scale-out, replacement) would start broken, even after the refresh is cancelled |

### Root cause
The service unit asked systemd to append stdout to `/var/log/streamly/api.log` and to create `/var/log/streamly` (`LogsDirectory=`). systemd sets up standard output **before** it creates that folder. On a fresh server the folder doesn't exist, so every start of `streamly-api` failed at `ExecStartPre` with 209/STDOUT. The instances were otherwise healthy (EC2 status checks 3/3), but nothing listened on port 5001, so the load balancer's health check failed and Auto Scaling replaced them, forever.

Two gaps made it worse:
- `rollout.sh` only stopped after its **40-minute** deadline, relaunching broken servers the whole time.
- The pipeline publishes the new AMI **before** the rollout and didn't restore the old one when the rollout failed.

### Fix (branch `fix/api-log-directory`)
- Ansible creates `/var/log/streamly` (owner `streamly`) in the image. `LogsDirectory=` stays, because it makes the folder writable inside the `ProtectSystem=strict` sandbox.
- `rollout.sh` **fails fast**: after 3 health-check terminations during the refresh it cancels and exits (about 6 minutes instead of 40).
- `backend.Jenkinsfile`: if the rollout fails, SSM `/streamly/dev/api/ami_id` is **set back to the previous AMI** automatically.

### Verification
- The reproduction and the fix ran in the same systemd version as the servers (steps 6-7).
- The fail-fast query was tested against this refresh's real activity: 6 terminations since it started, 3 since 10:39, 1 since 10:44 (the same-second edge case was found and fixed). shellcheck and ansible-lint (production profile) pass.
- **Live (2027-01-02, `streamly-backend` after INC-021's fix, image `ami-05af1035ee8a6ef61`, `a9ee1a4`):** the instance refresh ran 11:46:00-11:51:07 and succeeded; both new servers started on the first try. A monitor calling `/api/health` every second recorded **877 requests, 877 × HTTP 200, 0 failures**, the version switching from `8a421b7` to `a9ee1a4`. The API log (`/streamly/dev/api`) shows `Connected to DB` and `Server listening` as JSON lines.

### Lessons
- **Test the image's boot, not just its build.** Packer, Ansible and all linters passed; only starting the service on a fresh server showed the bug. This is worth adding to the pipeline: boot the new AMI once before rolling it out.
- **Publish only what works:** the AMI pointer should change only after the new image is proven healthy, or be rolled back automatically (now the case).
- **Fail fast:** a rollout that can't succeed should stop within minutes, not after 40.
- The safety net worked as designed: the old servers were never removed, so users saw nothing.

## INC-020: API down 2.5 min: cancelling the refresh removed the healthy servers
- **Where:** production ASG, during the clean-up of INC-019. **Impact: SEV-1**, `/api/*` returned 502 from about **10:52:09 to 10:54:45** (~2.5 minutes). The website itself (S3/CloudFront) stayed up.
- **Trigger:** an operator action (by Claude, approved by the owner) to stop INC-019's loop: first `ssm put-parameter` back to the good AMI, then `aws autoscaling cancel-instance-refresh`.
- **Symptom:** right after the cancel, `/api/health` returned 502. Both targets in the target group were `unhealthy`.

### Timeline (UTC)
| Time | Event |
|---|---|
| ~10:51:50 | SSM pointer set back to `ami-06304fe0…` (good); refresh cancelled |
| 10:51:57-59 | One broken new server terminated, a replacement launched, still from the **broken** AMI (it launched seconds before the SSM change applied) |
| 10:52:09 | Auto Scaling terminates **both old, healthy servers** (`i-05ede062…`, `i-0d87c18a…`) to get back to 2 instances |
| 10:52:10 | 502: the only servers left are 2 broken ones |
| 10:53:29 | Both broken servers marked `Unhealthy` by hand (`set-instance-health`, no grace period): two replacements launch from the good AMI |
| 10:54:45 | 200 OK, version `8a421b7` |

### Root cause
During an instance refresh with `MaxHealthyPercentage = 200`, the group temporarily has up to 4 servers (2 old + 2 new). Cancelling the refresh brings it back to the desired 2, and **which servers go is decided by the termination policy**. The default policy doesn't prefer new servers (all of them use the same launch template version, because the AMI is resolved from SSM at launch), and here it removed the two old, healthy ones. Nothing in the cancel looks at health.

This also means the fail-fast cancel added for INC-019 would have caused the same outage automatically.

### Fix (same branch, `fix/api-log-directory`)
- `termination_policies = ["NewestInstance"]` on the Auto Scaling group: when there are too many servers (cancelled refresh, scale-in), the newest, unproven ones go first.

### Verification
- Recovery observed live: new servers from the good AMI, health 200 at 10:54:45.
- The platform apply at ~11:05 set the group's termination policy to `NewestInstance` (checked with `describe-auto-scaling-groups`). The next rollout (see INC-019) completed with 0 failed requests.

### Lessons
- **An undo can be riskier than the failure.** The broken rollout was harmless (old servers serving); the clean-up caused the outage. Before an action on a live system, ask: *which servers will AWS pick?*
- Safer clean-up of a broken refresh: first mark the new, broken servers `Unhealthy` (or terminate them), then cancel. Or simply let the old servers keep serving and fix forward.
- The monitoring from Phase 6 wasn't fully deployed yet (the platform apply hadn't run), so no alarm fired. With it in place, `healthy-hosts-low` and `site-down` would have emailed within 2-3 minutes.

## INC-021: Rollout crashed: pipeline role missing a permission
- **Where:** `streamly-backend` #9 (`1b68e66`, the INC-019/020 fixes), rollout stage. **Impact:** SEV-2; users not affected. The new image `ami-0dcffcf6eb536b7b8` was built but not rolled out.
- **Symptom:** 2 seconds after `Instance refresh … started`: `AccessDenied … streamly-ci-backend … is not authorized to perform: autoscaling:DescribeScalingActivities`. Build FAILURE.
- **Debug:** SSM history showed the new AMI published at 11:20:25 and the old one restored at 11:20:32; the Jenkins console log (read through the Jenkins API) had the AccessDenied line.
- **Root cause:** the fail-fast check added for INC-019 calls `DescribeScalingActivities`. It was tested on the laptop **with admin credentials**; the pipeline's least-privilege role doesn't include that action. With `set -e`, the failed call ended the script.
- **What worked:** the automatic rollback (also new in INC-019) ran for the first time and pointed SSM back at the good image within 2 seconds. The refresh that had already started kept going, harmlessly replacing good servers with the same good image.
- **Fix (branch `fix/ci-role-scaling-activities`):** the action is added to the `RollingDeploy` statement of `streamly-ci-backend` (`infra/terraform/ci`, applied by an admin; plan: 1 in-place change). The check now can't abort a rollout: a failed lookup prints a warning and counts 0 (tested with a stub `aws` that returns AccessDenied).
- **Verified:** the permission is in the live role (`iam get-role-policy`), and the next `streamly-backend` run completed its rollout with 0 failed requests (INC-019, verification).
- **Lesson:** test scripts with the identity that will run them (assume the CI role locally), not with an admin session that can do everything.

---

## Open problems
| Problem | Effect | Next step |
|---|---|---|
| SSM **Run Command** returns `AccessDenied` on the servers; **Session Manager works** (same server, same account) | Can't run one-off commands remotely; a shell works | Known so far: no IAM denial in CloudTrail; a freshly built server with a clean agent state fails the same way (so it isn't stale state baked into the image); the agent's log (`/streamly/dev/system`, `<instance>/ssm-agent`) shows it connected over the `ssmmessages` control channel and **never received the command**, so it's rejected before delivery. Next: agent debug logging, or an AWS support case |
| The new image isn't booted before the rollout (INC-019) | A broken image is found only by the rolling deploy (the old servers stay, so users are safe) | Pipeline step: launch the new AMI once and check the service starts |
| Packer warning: `ec2:DescribeInstanceTypeOfferings` not allowed for `streamly-ci-backend` | Cosmetic; Packer picks a subnet itself | Optionally grant the read-only action |
