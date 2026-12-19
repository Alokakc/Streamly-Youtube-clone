# Golden image for the Streamly API.
#
#   packer init  infra/packer
#   packer build -var git_sha=abc1234 -var app_archive=$PWD/build/server.tar.gz infra/packer
#
# Packer launches a temporary t3.micro from the latest official Ubuntu 24.04 AMI
# in the account's DEFAULT VPC (so building an image doesn't need our platform
# stack), runs the Ansible playbook over SSH, saves an AMI and deletes the
# instance, key pair and security group again.

packer {
  required_version = ">= 1.11.0"

  required_plugins {
    amazon = {
      source  = "github.com/hashicorp/amazon"
      version = "~> 1.3"
    }
    ansible = {
      source  = "github.com/hashicorp/ansible"
      version = "~> 1.1"
    }
  }
}

variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "instance_type" {
  type    = string
  default = "t3.micro"
}

variable "git_sha" {
  type        = string
  description = "Commit the image is built from; ends up in the AMI name and tags."
}

variable "app_archive" {
  type        = string
  description = "Absolute path to server.tar.gz (git archive of server/)."
}

locals {
  timestamp = formatdate("YYYYMMDDhhmmss", timestamp())
  ami_name  = "streamly-api-${var.git_sha}-${local.timestamp}"

  tags = {
    Name      = local.ami_name
    Project   = "streamly"
    Component = "api"
    GitSha    = var.git_sha
    BuiltBy   = "packer"
  }
}

source "amazon-ebs" "api" {
  region        = var.aws_region
  instance_type = var.instance_type

  ami_name        = local.ami_name
  ami_description = "Streamly API ${var.git_sha} on Ubuntu 24.04"

  # Latest official Ubuntu 24.04 LTS from Canonical (owner id 099720109477).
  source_ami_filter {
    filters = {
      name                = "ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"
      root-device-type    = "ebs"
      virtualization-type = "hvm"
    }
    owners      = ["099720109477"]
    most_recent = true
  }

  ssh_username                              = "ubuntu"
  associate_public_ip_address               = true
  temporary_security_group_source_public_ip = true # SSH only from the machine running Packer

  # IMDSv2 on the build instance, and baked into the AMI as a requirement.
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }
  imds_support = "v2.0"

  launch_block_device_mappings {
    device_name           = "/dev/sda1"
    volume_size           = 8
    volume_type           = "gp3"
    delete_on_termination = true
  }

  tags          = local.tags
  snapshot_tags = local.tags
  run_tags = {
    Name    = "packer-build-streamly-api"
    Project = "streamly"
  }
}

build {
  name    = "streamly-api"
  sources = ["source.amazon-ebs.api"]

  provisioner "ansible" {
    playbook_file = "${path.root}/../ansible/playbooks/api-image.yml"
    user          = "ubuntu"
    use_proxy     = false # connect straight over SSH (faster, fewer surprises)
    extra_arguments = [
      "--extra-vars", "app_archive=${var.app_archive} app_version=${var.git_sha}",
    ]
    ansible_env_vars = [
      "ANSIBLE_CONFIG=${path.root}/../ansible/ansible.cfg",
      "ANSIBLE_HOST_KEY_CHECKING=False",
    ]
  }

  # The pipeline reads the new AMI id from this file.
  post-processor "manifest" {
    output     = "packer-manifest.json"
    strip_path = true
    custom_data = {
      git_sha = var.git_sha
    }
  }
}
