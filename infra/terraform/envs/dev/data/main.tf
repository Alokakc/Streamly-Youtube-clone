# DATA stack (dev): the PostgreSQL database. Long-lived like foundation (user
# data must survive platform rebuilds) but kept separate because it is the one
# long-lived piece that costs real money (~$15/month running) and has its own
# lifecycle: the pipeline STOPS it when the platform is destroyed and STARTS it
# before the platform is built. Stopped, only storage is billed (~$2.5/month).
#
#   foundation (VPC, subnets) ─▶ data (RDS) ─▶ platform (servers attach db-clients SG)

locals {
  name       = "${var.project}-${var.environment}" # streamly-dev
  foundation = data.terraform_remote_state.foundation.outputs
}

data "terraform_remote_state" "foundation" {
  backend = "s3"
  config = {
    bucket = "streamly-tfstate-986281582021"
    key    = "envs/dev/foundation.tfstate"
    region = "ap-south-1"
  }
}

module "database" {
  source = "../../../modules/database"

  name                = local.name
  vpc_id              = local.foundation.vpc_id
  subnet_ids          = local.foundation.database_subnet_ids
  deletion_protection = var.deletion_protection
}
