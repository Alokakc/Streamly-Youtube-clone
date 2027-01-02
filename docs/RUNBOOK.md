# Streamly on AWS: runbook

How to set everything up from zero, deploy, operate and tear down. The design behind it is in
[ARCHITECTURE.md](ARCHITECTURE.md).

Region: `ap-south-1`. Environment: `dev`. Account-specific names use the account id
(`streamly-media-<account>`, `streamly-tfstate-<account>`).

## 0. Prerequisites (laptop)

- Docker Desktop (Jenkins runs in it), Git, Terraform >= 1.10, AWS CLI v2
- An AWS admin session for the one-time steps: `aws login` (or SSO)
- A Google Cloud project, for "Continue with Google" (step 1.3)
- `server/.env` and `client/.env` filled in (see README). They are the source for the
  secrets in step 3 and are never committed.

## 1. One-time setup (admin, from the laptop)

Done once per AWS account, in this order:

```bash
# 1. The Terraform state bucket (local state, protected from destroy)
terraform -chdir=infra/terraform/bootstrap init
terraform -chdir=infra/terraform/bootstrap apply

# 2. Jenkins' IAM user and its 3 pipeline roles
terraform -chdir=infra/terraform/ci init
terraform -chdir=infra/terraform/ci apply

# 3. Google sign-in: see "Google OAuth client" below, then (in your own terminal,
#    it asks for the values with hidden input):
bash scripts/put-google-oauth.sh dev

# 4. Where alerts go (alarms + monthly cost alert); asks for the address
bash scripts/put-alert-email.sh dev

# 5. Jenkins (generates the admin password, SSH key and AWS key files, all git-ignored)
cd infra/jenkins
./setup.sh
docker compose up -d --build
```

Open <http://localhost:8080>, sign in as `admin` with the password from
`infra/jenkins/secrets/jenkins_admin_password`. The four `streamly-*` jobs and the
`tools-agent` node are created automatically.

> Jenkins builds from **GitHub `master`**. Merge changes there before running a pipeline.

### Google OAuth client (once)

Google Cloud Console -> APIs & Services:

1. **OAuth consent screen**: app name *Streamly*, user type *External*, authorised domain
   `amazoncognito.com`. While in *Testing* mode, add the Google accounts that may sign in
   as test users.
2. **Credentials -> Create credentials -> OAuth client ID -> Web application**:
   - Authorised JavaScript origin: `https://streamlyhub.auth.ap-south-1.amazoncognito.com`
   - Authorised redirect URI: `https://streamlyhub.auth.ap-south-1.amazoncognito.com/oauth2/idpresponse`
3. Store the client ID and secret with `bash scripts/put-google-oauth.sh dev` (never in chat,
   git or `.env`). The data stack reads them and connects Google to Cognito.

To build the data stack without Google (email + password only): apply it with
`enable_google_sign_in = false`.

## 2. First deploy

| Step | Jenkins job | Parameters | Notes |
|---|---|---|---|
| 1 | `streamly-infra` | `STACK=foundation`, `ACTION=apply` | Network, buckets, NAT Elastic IP, certificates, alert topics, cost alert, log groups. Approve the plan, then click **Confirm subscription** in the two emails from AWS Notifications |
| 2 | `streamly-infra` | `STACK=data`, `ACTION=apply` | PostgreSQL (~10-15 min to create) and the Cognito user pool with its login pages. Needs the Google client in SSM (step 1.3). The pipeline stops the database afterwards if the platform is down |
| 3 | `streamly-release` | | backend AMI -> platform apply (approve the plan) -> frontend. ~25 min |

The app URL is the `app_url` output, also stored in SSM `/streamly/dev/deploy/app_url`.

Check it:

```bash
curl -s https://streamlyhub.click/api/health    # {"status":"ok","db":true,"version":"<git sha>"}
```

## 3. Day-to-day

| Change | Run |
|---|---|
| API code (`server/`) or Ansible roles | `streamly-backend` (new AMI + rolling deploy, zero downtime) |
| React app (`client/`) | `streamly-frontend` |
| Infrastructure (`infra/terraform`) | `streamly-infra` with `ACTION=plan`, review, then `apply` |
| Rotate the Google OAuth secret | New secret in Google Cloud Console, `bash scripts/put-google-oauth.sh dev`, then `STACK=data` apply |
| Remove old uploads after the Cognito switch | The Phase 4 migration deleted pre-Cognito accounts and their rows; their files stay in the media bucket under `videos/<old-id>/` and `thumbnails/<old-id>/`. Delete them in the S3 console if wanted |

### Roll back the API

The failed build's log prints the previous AMI id. Otherwise:

```bash
aws ec2 describe-images --owners self --filters Name=tag:Project,Values=streamly \
  --query 'reverse(sort_by(Images,&CreationDate))[].[ImageId,Name]' --output table
```

Run `streamly-backend` with `ROLLBACK_TO_AMI=ami-...`. It skips the build, points SSM at that
image and does a rolling replace.

### Roll back the frontend

Re-run `streamly-frontend` on the previous commit (revert on `master`, then run). Old asset
files stay in the bucket for at least 7 days, so this is instant.

### Shell on a server (no SSH)

```bash
aws ssm start-session --target <instance-id>      # needs the Session Manager plugin
sudo tail -f /var/log/streamly/api.log             # API log (JSON lines)
systemctl status streamly-api                      # service state, restarts
cat /opt/streamly/VERSION                          # which git SHA this image runs
```

Usually you don't need a shell: the logs are in CloudWatch (next section).

### Monitoring, alerts and logs

- **Alerts** arrive by email (SNS topic `streamly-dev-alerts`, plus one in us-east-1 for the
  uptime check). Every alarm sends a second email when it is back to OK. The list of alarms
  and what each means: ARCHITECTURE.md §6a.
- **Dashboard:** CloudWatch -> Dashboards -> `streamly-dev` (exists while the platform is up;
  `terraform output dashboard_url` in the platform stack).
- **Cost alert:** budget `streamly-dev-monthly`, $50/month before credits, emails at 50 / 80 /
  100 % and when the forecast passes 100 %.
- **Logs** (kept 14 days, also after servers are replaced or the platform is destroyed):

| Log group | Streams | Content |
|---|---|---|
| `/streamly/dev/api` | one per instance id | API log: JSON, one line per request (`method`, `path`, `status`, `ms`) plus errors with stack traces |
| `/streamly/dev/system` | `<instance>/cloud-init`, `<instance>/ssm-agent`, `<instance>/ssm-agent-errors` | Boot (user data) output and the SSM agent's own logs |
| `/aws/rds/instance/streamly-dev/postgresql` | | PostgreSQL log (connections, errors) |

```bash
aws logs tail /streamly/dev/api --follow                                   # live, all servers
aws logs tail /streamly/dev/api --since 1h --filter-pattern '{ $.level = "error" }'
aws logs tail /streamly/dev/system --since 1h --log-stream-name-prefix i-  # boot / SSM agent
```

CloudWatch -> Logs Insights, group `/streamly/dev/api`, for example the slowest routes:

```
filter msg = "request" | stats count(*) as requests, avg(ms) as avg_ms, pct(ms, 95) as p95_ms by path | sort p95_ms desc
```

## 4. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/api/*` returns 403 "Forbidden" | Request reached the ALB without the origin header | Only CloudFront may call the ALB; use the CloudFront URL, never the ALB DNS |
| `/api/health` returns 503 / `"db":false` | Servers can't query PostgreSQL | Database stopped (`STACK=platform` apply starts it), or look for TLS/auth errors in the API log (CloudWatch `/streamly/dev/api`) |
| 502/504 from CloudFront | No healthy target | EC2 -> Target groups -> `streamly-dev-api` -> health; then the API log, and `/streamly/dev/system` (`<instance>/cloud-init`) if the server never started the app |
| Service won't start, log says `streamly-fetch-config: <KEY> missing under ...` | `COGNITO_*` missing (data stack not applied) or the platform's DB settings are missing | Apply `STACK=data`, then the platform |
| Service restarts, log says `Database not ready` / `P1011` | Migrations or TLS to RDS failed | The full error (`error.message`) is in the API log: CloudWatch `/streamly/dev/api`, or `/var/log/streamly/api.log` on the server. P1011 = certificate problem, P1000 = wrong credentials |
| `streamly-infra` platform apply fails at Preflight | No AMI, or sign-in not configured | Run `streamly-backend` (the release job does the AMI); apply `STACK=data` for `COGNITO_*` |
| Data stack plan fails: `ParameterNotFound ... GOOGLE_CLIENT_ID` | Google OAuth client not stored yet | `bash scripts/put-google-oauth.sh dev` (step 1.3) |
| Google page says `redirect_uri_mismatch` | The OAuth client's redirect URI is wrong | It must be exactly `https://streamlyhub.auth.ap-south-1.amazoncognito.com/oauth2/idpresponse` |
| Google says "Access blocked: app not verified" / user not allowed | Consent screen in *Testing* mode | Add the account as a test user (or publish the app) |
| Back on the site with "Sign-in failed" | The callback couldn't finish | API log, filter `{ $.msg = "Sign-in callback failed" }`: its `error.message` says why |
| Verification / reset emails don't arrive | Cognito's built-in sender allows 50 emails a day | Wait, or configure Amazon SES |
| Platform apply stops at Preflight: `No database streamly-dev` | The data stack isn't built | `STACK=data`, `ACTION=apply` first |
| No alert emails at all | Subscription not confirmed, or no address stored | SNS -> Topics -> `streamly-dev-alerts` -> Subscriptions must say *Confirmed*. Otherwise `bash scripts/put-alert-email.sh dev`, foundation apply, click the link in the email |
| Alert email "ALARM: streamly-dev-…" | See ARCHITECTURE.md §6a for what each alarm means | Open the dashboard, then the API log for the same minutes |
| Platform apply waits, then fails at the Auto Scaling group (`waiting for ELB capacity`) | New servers never passed the health check | Same as 502/504 above: the API log and `<instance>/cloud-init`. The apply fails on purpose instead of leaving a broken site |
| Dashboard shows no memory/disk lines | The servers run an image without the CloudWatch agent | Run `streamly-backend` (new image + rolling deploy) |
| Site doesn't resolve right after a rebuild, but works on mobile data | Your router cached "no such name" while the platform was down | Wait, or use DNS 8.8.8.8 / 1.1.1.1 and `ipconfig /flushdns` |
| Browser shows a certificate error, or the site doesn't resolve | Platform not up (the DNS records belong to it), or DNS still propagating after an apply | Wait a few minutes; `nslookup streamlyhub.click` should return CloudFront addresses |
| Video upload fails with a CORS error | Media bucket CORS doesn't allow the origin | `cors_allowed_origins` in the foundation stack |
| Jenkins node `tools-agent` offline | Agent container down | `docker compose ps`, `docker compose logs agent` |

## 5. Tear down (stop all charges)

**After every session** (keeps videos, the NAT IP and the database; nothing billed per hour remains):

- `streamly-infra`: `STACK=platform`, `ACTION=destroy`, `CONFIRM_DESTROY=streamly-dev-platform`.
  The pipeline then **stops the database** (only storage is billed while stopped).

Next session: `streamly-infra` with `STACK=platform`, `ACTION=apply` (it starts the database first,
~5 min). Run `streamly-release` only for new server code and `streamly-frontend` only for new
client code. The URL stays `https://streamlyhub.click`.

**Final teardown** (everything):

1. `streamly-infra`: platform destroy (as above)
2. Database, two deliberate steps (deletion protection):
   - set `deletion_protection = false` in `infra/terraform/envs/dev/data/variables.tf` (PR), then
     `STACK=data`, `ACTION=apply`
   - `STACK=data`, `ACTION=destroy`, `CONFIRM_DESTROY=streamly-dev-data`. RDS keeps a final
     snapshot `streamly-dev-final`: delete it in the RDS console (Snapshots) if the data isn't needed.
     Retained automated backups expire after 7 days.
3. `streamly-infra`: `STACK=foundation`, `ACTION=destroy`, `CONFIRM_DESTROY=streamly-dev-foundation`.
   This also deletes all AMIs and their snapshots and the SSM secrets (not Terraform-managed).
4. From the laptop, as admin:
   ```bash
   terraform -chdir=infra/terraform/ci destroy
   # The state bucket has prevent_destroy. Remove that lifecycle block first, then:
   aws s3 rm s3://streamly-tfstate-<account> --recursive    # plus old versions (console: Empty bucket)
   terraform -chdir=infra/terraform/bootstrap destroy
   ```
5. Stop Jenkins: `cd infra/jenkins && docker compose down -v`
6. The domain and its hosted zone are not Terraform-managed: delete the hosted zone in Route 53
   ($0.50/month) if you no longer want the domain; the registration simply expires (auto-renew is off).
7. Check: AWS Billing -> Bills (current month), and the Resource Groups Tag Editor for
   `Project=streamly` in `ap-south-1` and `us-east-1` (CloudFront).
