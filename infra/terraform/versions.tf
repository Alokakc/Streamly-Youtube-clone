terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # State is kept locally for now (terraform.tfstate, git-ignored).
  # When the Jenkins pipeline is added, this moves to an S3 backend so
  # Jenkins and your laptop share one state.
}

provider "aws" {
  region = var.aws_region

  # Every resource gets these tags, so the AWS Billing console can show
  # exactly what this project costs, and nothing gets forgotten.
  default_tags {
    tags = {
      Project   = var.project
      ManagedBy = "terraform"
    }
  }
}

data "aws_caller_identity" "current" {}
