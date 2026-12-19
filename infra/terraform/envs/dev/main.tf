locals {
  name = "${var.project}-${var.environment}" # e.g. streamly-dev
}

module "network" {
  source = "../../modules/network"

  name               = local.name
  vpc_cidr           = "10.20.0.0/16"
  az_count           = 2
  single_nat_gateway = true # dev: one NAT to save cost; prod would use one per AZ
}

module "storage" {
  source = "../../modules/storage"

  name_prefix          = var.project
  cors_allowed_origins = var.cors_allowed_origins
}
