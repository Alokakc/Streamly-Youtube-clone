# Streamly on AWS: runbook

How to set everything up from zero, deploy, operate and tear down. The design behind it is in
[ARCHITECTURE.md](ARCHITECTURE.md).

Region: `ap-south-1`. Environment: `dev`. Account-specific names use the account id
(`streamly-media-<account>`, `streamly-tfstate-<account>`).

## 0. Prerequisites (laptop)

- Docker Desktop (Jenkins runs in it), Git, Terraform >= 1.10, AWS CLI v2
- An AWS admin session for the one-time steps: `aws login` (or SSO)
- Firebase project (Google sign-in)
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

# 3. Application secrets into SSM (SecureString). Reads server/.env and client/.env,
#    prints only parameter names. A fresh random JWT secret is generated for AWS.
bash scripts/put-app-secrets.sh dev

# 4. Jenkins (generates the admin password, SSH key and AWS key files, all git-ignored)
cd infra/jenkins
./setup.sh
docker compose up -d --build
```

Open <http://localhost:8080>, sign in as `admin` with the password from
`infra/jenkins/secrets/jenkins_admin_password`. The four `streamly-*` jobs and the
`tools-agent` node are created automatically.

> Jenkins builds from **GitHub `master`**. Merge changes there before running a pipeline.

## 2. First deploy

| Step | Jenkins job | Parameters | Notes |
|---|---|---|---|
| 1 | `streamly-infra` | `STACK=foundation`, `ACTION=apply` | Network, buckets, NAT Elastic IP, certificates. Approve the plan |
| 2 | `streamly-infra` | `STACK=data`, `ACTION=apply` | PostgreSQL (~10-15 min to create). The pipeline stops it afterwards if the platform is down |
| 3 | `streamly-release` | | backend AMI -> platform apply (approve the plan) -> frontend. ~25 min |
| 4 | (manual, **once**) | | Firebase console -> Authentication -> Settings -> Authorized domains: add `streamlyhub.click` for Google sign-in |

The app URL is the `app_url` output, also stored in SSM `/streamly/dev/deploy/app_url`.

Check it:

```bash
curl -s https://streamlyhub.click/api/health    # {"status":"ok","db":true}
```

## 3. Day-to-day

| Change | Run |
|---|---|
| API code (`server/`) or Ansible roles | `streamly-backend` (new AMI + rolling deploy, zero downtime) |
| React app (`client/`) | `streamly-frontend` |
| Infrastructure (`infra/terraform`) | `streamly-infra` with `ACTION=plan`, review, then `apply` |
| Rotate a secret | edit `.env` locally, `bash scripts/put-app-secrets.sh dev`, then `streamly-backend` (servers read config at boot) |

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
sudo journalctl -u streamly-api -f                 # API logs
cat /opt/streamly/VERSION                          # which git SHA this image runs
```

## 4. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/api/*` returns 403 "Forbidden" | Request reached the ALB without the origin header | Only CloudFront may call the ALB; use the CloudFront URL, never the ALB DNS |
| `/api/health` returns 503 / `"db":false` | Servers can't query PostgreSQL | Database stopped (`STACK=platform` apply starts it), or check `journalctl -u streamly-api` for TLS/auth errors |
| 502/504 from CloudFront | No healthy target | EC2 -> Target groups -> `streamly-dev-api` -> health; `journalctl -u streamly-api` on the instance |
| Service won't start, log says `streamly-fetch-config: <KEY> missing under ...` | SSM secrets not set, or the platform stack's DB settings are missing | `bash scripts/put-app-secrets.sh dev`; re-apply the platform |
| Service restarts, log says `Database not ready` / `P1011` | Migrations or TLS to RDS failed | The full error is in `journalctl -u streamly-api`; P1011 = certificate problem, P1000 = wrong credentials |
| `streamly-infra` platform apply fails at Preflight | No AMI or no secrets yet | Run `streamly-backend` / `put-app-secrets.sh` first (the release job does the AMI) |
| Google sign-in popup fails (`auth/unauthorized-domain`) | `streamlyhub.click` not authorized in Firebase | Step 2.4 (once) |
| Platform apply stops at Preflight: `No database streamly-dev` | The data stack isn't built | `STACK=data`, `ACTION=apply` first |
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
6. (Once the MongoDB era is over: delete the Atlas cluster in the Atlas console.)
   The domain and its hosted zone are not Terraform-managed: delete the hosted zone in Route 53
   ($0.50/month) if you no longer want the domain; the registration simply expires (auto-renew is off).
7. Check: AWS Billing -> Bills (current month), and the Resource Groups Tag Editor for
   `Project=streamly` in `ap-south-1` and `us-east-1` (CloudFront).
