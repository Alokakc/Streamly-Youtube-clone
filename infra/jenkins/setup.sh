#!/usr/bin/env bash
# One-time local setup for Jenkins: creates the secrets docker compose mounts.
# Nothing created here is committed (see .gitignore).
#
# Needs: ssh-keygen, terraform, and an admin AWS session (`aws login`), because
# the Jenkins access key is read from the CI stack's Terraform outputs.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p secrets

# 1. Admin password for the Jenkins UI
if [[ ! -s secrets/jenkins_admin_password ]]; then
  head -c 18 /dev/urandom | base64 | tr -d '/+=\n' > secrets/jenkins_admin_password
  echo "created secrets/jenkins_admin_password"
fi

# 2. SSH key pair: controller -> build agent
if [[ ! -s secrets/agent_ssh_key ]]; then
  ssh-keygen -t ed25519 -N "" -C "jenkins-controller" -f secrets/agent_ssh_key >/dev/null
  echo "created secrets/agent_ssh_key"
fi
echo "JENKINS_AGENT_SSH_PUBKEY=$(cat secrets/agent_ssh_key.pub)" > .env

# 3. AWS access key of the streamly-jenkins IAM user (from infra/terraform/ci)
tf_ci="../terraform/ci"
terraform -chdir="$tf_ci" output -raw jenkins_access_key_id > secrets/aws_access_key_id
terraform -chdir="$tf_ci" output -raw jenkins_secret_access_key > secrets/aws_secret_access_key
echo "wrote AWS credentials of streamly-jenkins"

echo
echo "Done. Start Jenkins with:  docker compose up -d --build"
echo "Then open http://localhost:8080  (user: admin, password in secrets/jenkins_admin_password)"
