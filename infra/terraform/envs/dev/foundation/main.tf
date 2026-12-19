# FOUNDATION stack (dev): long-lived, nearly free resources that must survive
# a teardown of the platform: uploaded videos, the built frontend, the local
# developer user. Destroyed only at the very end of the project.

module "storage" {
  source = "../../../modules/storage"

  name_prefix          = var.project
  cors_allowed_origins = var.cors_allowed_origins
}

# Outbound IP of the API servers (attached to the NAT Gateway in the platform
# stack). Kept here so it survives platform rebuilds: MongoDB Atlas allows only
# this address, and that allowlist entry never has to change.
resource "aws_eip" "nat" {
  domain = "vpc"
  tags   = { Name = "${var.project}-${var.environment}-nat" }
}
