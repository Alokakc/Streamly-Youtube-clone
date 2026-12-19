# Jenkins build agent with every tool the Streamly pipelines need, pinned.
# The controller connects to it over SSH and runs all builds here; the
# controller itself runs no builds (numExecutors: 0).
#
# Upgrading a tool = changing a version below in a pull request.

FROM jenkins/ssh-agent:latest-jdk21

ARG TERRAFORM_VERSION=1.17.3
ARG PACKER_VERSION=1.16.3
ARG TFLINT_VERSION=0.66.0
ARG NODE_MAJOR=22

USER root
SHELL ["/bin/bash", "-o", "pipefail", "-c"]

# Base tools
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl git gnupg jq unzip openssh-client python3 python3-venv \
 && rm -rf /var/lib/apt/lists/*

# Terraform + Packer: official release zips, checksum-verified
RUN set -eux; \
    for tool in "terraform:${TERRAFORM_VERSION}" "packer:${PACKER_VERSION}"; do \
      name="${tool%%:*}"; ver="${tool##*:}"; \
      base="https://releases.hashicorp.com/${name}/${ver}"; \
      curl -fsSLO "${base}/${name}_${ver}_linux_amd64.zip"; \
      curl -fsSL "${base}/${name}_${ver}_SHA256SUMS" | grep "linux_amd64.zip" | sha256sum -c -; \
      unzip -o "${name}_${ver}_linux_amd64.zip" "${name}" -d /usr/local/bin; \
      rm "${name}_${ver}_linux_amd64.zip"; \
    done; \
    terraform version; packer version

# TFLint
RUN curl -fsSL "https://github.com/terraform-linters/tflint/releases/download/v${TFLINT_VERSION}/tflint_linux_amd64.zip" -o /tmp/tflint.zip \
 && unzip /tmp/tflint.zip -d /usr/local/bin && rm /tmp/tflint.zip && tflint --version

# AWS CLI v2
RUN curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o /tmp/awscli.zip \
 && unzip -q /tmp/awscli.zip -d /tmp && /tmp/aws/install && rm -rf /tmp/aws /tmp/awscli.zip && aws --version

# Node.js (same major version as the servers)
RUN curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /usr/share/keyrings/nodesource.gpg \
 && echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_${NODE_MAJOR}.x nodistro main" > /etc/apt/sources.list.d/nodesource.list \
 && apt-get update && apt-get install -y --no-install-recommends nodejs \
 && rm -rf /var/lib/apt/lists/* && node --version

# Ansible, ansible-lint and Checkov in an isolated Python environment
ENV PATH="/opt/venv/bin:${PATH}"
RUN python3 -m venv /opt/venv \
 && pip install --no-cache-dir "ansible>=10,<12" "ansible-lint>=24" "checkov>=3" \
 && ansible --version | head -1 && checkov --version

# Jenkins starts builds over SSH, where /opt/venv/bin isn't on PATH:
# link the Python tools into /usr/local/bin (their shebangs point into the venv).
RUN for t in ansible ansible-playbook ansible-galaxy ansible-lint checkov; do \
      ln -sf "/opt/venv/bin/${t}" "/usr/local/bin/${t}"; \
    done
