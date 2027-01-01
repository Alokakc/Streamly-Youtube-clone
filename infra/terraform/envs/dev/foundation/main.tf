# FOUNDATION stack (dev): long-lived, nearly free resources that must survive
# a teardown of the platform: the network (VPC, subnets, routes), uploaded
# videos, the built frontend, the NAT IP, the domain's certificates, the local
# developer user. Destroyed only at the very end of the project.

# VPC, subnets, route tables, Internet Gateway, S3 endpoint: all free. Kept here
# so the database (data stack) has a network that outlives the platform. The
# NAT Gateway is billed per hour, so it is created by the platform stack.
module "network" {
  source = "../../../modules/network"

  name     = "${var.project}-${var.environment}"
  vpc_cidr = "10.20.0.0/16"
  az_count = 2
}

module "storage" {
  source = "../../../modules/storage"

  name_prefix          = var.project
  cors_allowed_origins = var.cors_allowed_origins
}

# Outbound IP of the API servers (attached to the NAT Gateway in the platform
# stack). Kept here so it survives platform rebuilds: a fixed address is what a
# third party's allowlist needs. (It was for MongoDB Atlas, now gone; nothing
# allowlists it today.)
resource "aws_eip" "nat" {
  domain = "vpc"
  tags   = { Name = "${var.project}-${var.environment}-nat" }

  depends_on = [module.network] # an EIP in a VPC needs the Internet Gateway
}
