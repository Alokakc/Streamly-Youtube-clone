# CI identity for Jenkins (applied once by an admin, like bootstrap).
#
#   streamly-jenkins (IAM user, access key in Jenkins)
#       └─ can ONLY assume one role per pipeline:
#            streamly-ci-infra     Terraform: build / destroy the stacks
#            streamly-ci-backend   Packer image builds + rolling deploys
#            streamly-ci-frontend  upload the React build to the web bucket
#
# Least privilege per pipeline: the frontend job can't touch the network, the
# backend job can't delete the VPC. Role sessions are short-lived (1-2 h).

terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    bucket       = "streamly-tfstate-986281582021"
    key          = "ci/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = var.project
      ManagedBy = "terraform"
      Stack     = "ci"
    }
  }
}

variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "project" {
  type    = string
  default = "streamly"
}

variable "environment" {
  type    = string
  default = "dev"
}

data "aws_caller_identity" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = var.aws_region
  ssm_arn    = "arn:aws:ssm:${local.region}:${local.account_id}:parameter/${var.project}/${var.environment}"
  web_bucket = "arn:aws:s3:::${var.project}-web-${local.account_id}"
}

# ---------- The Jenkins user: assume-role only ----------

resource "aws_iam_user" "jenkins" {
  name = "${var.project}-jenkins"
}

data "aws_iam_policy_document" "jenkins_assume" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]
    resources = [
      aws_iam_role.infra.arn,
      aws_iam_role.backend.arn,
      aws_iam_role.frontend.arn,
    ]
  }
}

resource "aws_iam_user_policy" "jenkins" {
  name   = "assume-ci-roles"
  user   = aws_iam_user.jenkins.name
  policy = data.aws_iam_policy_document.jenkins_assume.json
}

resource "aws_iam_access_key" "jenkins" {
  user = aws_iam_user.jenkins.name
}

data "aws_iam_policy_document" "trust_jenkins" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]
    principals {
      type        = "AWS"
      identifiers = [aws_iam_user.jenkins.arn]
    }
  }
}

# ---------- Role: infra (Terraform) ----------

resource "aws_iam_role" "infra" {
  name                 = "${var.project}-ci-infra"
  assume_role_policy   = data.aws_iam_policy_document.trust_jenkins.json
  max_session_duration = 7200 # CloudFront create/delete can take a while
}

# PowerUser covers EC2/VPC/ELB/ASG/CloudFront/S3/SSM but no IAM (except
# service-linked roles). IAM rights are added below, limited to this project.
resource "aws_iam_role_policy_attachment" "infra_poweruser" {
  role       = aws_iam_role.infra.name
  policy_arn = "arn:aws:iam::aws:policy/PowerUserAccess"
}

data "aws_iam_policy_document" "infra_iam" {
  statement {
    sid = "ManageProjectIamOnly"
    actions = [
      "iam:CreateRole", "iam:DeleteRole", "iam:GetRole", "iam:TagRole", "iam:UntagRole",
      "iam:UpdateRole", "iam:UpdateAssumeRolePolicy", "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies", "iam:PutRolePolicy", "iam:GetRolePolicy",
      "iam:DeleteRolePolicy", "iam:AttachRolePolicy", "iam:DetachRolePolicy",
      "iam:ListInstanceProfilesForRole", "iam:PassRole",
      "iam:CreateInstanceProfile", "iam:DeleteInstanceProfile", "iam:GetInstanceProfile",
      "iam:AddRoleToInstanceProfile", "iam:RemoveRoleFromInstanceProfile",
      "iam:TagInstanceProfile", "iam:UntagInstanceProfile",
      "iam:CreateUser", "iam:DeleteUser", "iam:GetUser", "iam:TagUser", "iam:UntagUser",
      "iam:PutUserPolicy", "iam:GetUserPolicy", "iam:DeleteUserPolicy", "iam:ListUserPolicies",
      "iam:ListAttachedUserPolicies", "iam:CreateAccessKey", "iam:DeleteAccessKey",
      "iam:ListAccessKeys", "iam:ListGroupsForUser", "iam:ListSSHPublicKeys",
      "iam:ListServiceSpecificCredentials", "iam:ListSigningCertificates",
      "iam:ListMFADevices", "iam:GetLoginProfile",
    ]
    resources = [
      "arn:aws:iam::${local.account_id}:role/${var.project}-${var.environment}-*",
      "arn:aws:iam::${local.account_id}:instance-profile/${var.project}-${var.environment}-*",
      "arn:aws:iam::${local.account_id}:user/${var.project}-local-dev",
    ]
  }
}

resource "aws_iam_role_policy" "infra_iam" {
  name   = "project-iam"
  role   = aws_iam_role.infra.id
  policy = data.aws_iam_policy_document.infra_iam.json
}

# ---------- Role: backend (Packer + rolling deploy) ----------

resource "aws_iam_role" "backend" {
  name                 = "${var.project}-ci-backend"
  assume_role_policy   = data.aws_iam_policy_document.trust_jenkins.json
  max_session_duration = 7200 # image build + instance refresh
}

data "aws_iam_policy_document" "backend" {
  # What Packer's amazon-ebs builder needs (temporary instance, key, SG, AMI).
  statement {
    sid = "PackerBuild"
    actions = [
      "ec2:AttachVolume", "ec2:AuthorizeSecurityGroupIngress", "ec2:CopyImage",
      "ec2:CreateImage", "ec2:CreateKeyPair", "ec2:CreateSecurityGroup",
      "ec2:CreateSnapshot", "ec2:CreateTags", "ec2:CreateVolume",
      "ec2:DeleteKeyPair", "ec2:DeleteSecurityGroup", "ec2:DeleteSnapshot",
      "ec2:DeleteVolume", "ec2:DeregisterImage", "ec2:DescribeImageAttribute",
      "ec2:DescribeImages", "ec2:DescribeInstances", "ec2:DescribeInstanceStatus",
      "ec2:DescribeRegions", "ec2:DescribeSecurityGroups", "ec2:DescribeSnapshots",
      "ec2:DescribeSubnets", "ec2:DescribeTags", "ec2:DescribeVolumes",
      "ec2:DescribeVpcs", "ec2:DetachVolume", "ec2:GetPasswordData",
      "ec2:ModifyImageAttribute", "ec2:ModifyInstanceAttribute",
      "ec2:ModifySnapshotAttribute", "ec2:RegisterImage", "ec2:RunInstances",
      "ec2:StopInstances", "ec2:TerminateInstances", "ec2:DescribeKeyPairs",
    ]
    resources = ["*"]
  }

  statement {
    sid     = "PublishAmiId"
    actions = ["ssm:PutParameter", "ssm:GetParameter", "ssm:GetParameterHistory", "ssm:AddTagsToResource"]
    resources = [
      "${local.ssm_arn}/api/ami_id",
    ]
  }

  statement {
    sid       = "ReadDeployInfo"
    actions   = ["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"]
    resources = ["${local.ssm_arn}/deploy", "${local.ssm_arn}/deploy/*"]
  }

  statement {
    sid = "RollingDeploy"
    actions = [
      "autoscaling:StartInstanceRefresh", "autoscaling:DescribeInstanceRefreshes",
      "autoscaling:CancelInstanceRefresh", "autoscaling:DescribeAutoScalingGroups",
      "autoscaling:DescribeScalingActivities", # rollout.sh fail-fast: count health-check terminations
      "elasticloadbalancing:DescribeTargetHealth",
    ]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "backend" {
  name   = "backend-deploy"
  role   = aws_iam_role.backend.id
  policy = data.aws_iam_policy_document.backend.json
}

# ---------- Role: frontend (static upload) ----------

resource "aws_iam_role" "frontend" {
  name               = "${var.project}-ci-frontend"
  assume_role_policy = data.aws_iam_policy_document.trust_jenkins.json
}

data "aws_iam_policy_document" "frontend" {
  statement {
    sid       = "ListWebBucket"
    actions   = ["s3:ListBucket"]
    resources = [local.web_bucket]
  }

  statement {
    sid       = "WriteWebObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${local.web_bucket}/*"]
  }

  statement {
    sid       = "ReadDeployInfo"
    actions   = ["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"]
    resources = ["${local.ssm_arn}/deploy", "${local.ssm_arn}/deploy/*", "${local.ssm_arn}/web/*"]
  }
}

resource "aws_iam_role_policy" "frontend" {
  name   = "frontend-deploy"
  role   = aws_iam_role.frontend.id
  policy = data.aws_iam_policy_document.frontend.json
}

# ---------- Outputs (scripts/jenkins-aws-credentials.sh reads these) ----------

output "jenkins_access_key_id" {
  value = aws_iam_access_key.jenkins.id
}

output "jenkins_secret_access_key" {
  value     = aws_iam_access_key.jenkins.secret
  sensitive = true
}

output "role_arns" {
  value = {
    infra    = aws_iam_role.infra.arn
    backend  = aws_iam_role.backend.arn
    frontend = aws_iam_role.frontend.arn
  }
}
