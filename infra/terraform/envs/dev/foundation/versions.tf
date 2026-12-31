terraform {
  required_version = ">= 1.10" # S3 native state locking (use_lockfile)

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # Shared state: Jenkins and your laptop read and lock the same file.
  # The bucket comes from infra/terraform/bootstrap. Backend blocks can't use
  # variables, which is why the name is written out here.
  backend "s3" {
    bucket       = "streamly-tfstate-986281582021"
    key          = "envs/dev/foundation.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true # lock file next to the state in S3, no DynamoDB table needed
  }
}

provider "aws" {
  region = var.aws_region

  # Every resource gets these tags, so Billing can show exactly what this costs.
  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
      Stack       = "foundation"
    }
  }
}

# CloudFront only accepts certificates from us-east-1, whatever region the rest
# of the stack is in.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
      Stack       = "foundation"
    }
  }
}
