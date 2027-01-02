# PLATFORM stack (dev): everything that costs money by the hour. Built for a
# working session, destroyed afterwards. Uses the long-lived resources of the
# foundation stack (network, buckets, NAT IP, certificates) and the data stack
# (database) through their remote state.
#
#   Browser ─HTTPS─▶ streamlyhub.click (CloudFront) ─┬─ /api/* ─HTTPS─▶ origin.streamlyhub.click (ALB, public subnets)
#                                                      │                 ─▶ ASG (private subnets) ─5432/TLS─▶ RDS (database subnets)
#                                                      └─ rest ─▶ S3 web bucket

locals {
  name = "${var.project}-${var.environment}" # streamly-dev

  tags = {
    Project     = var.project
    Environment = var.environment
    ManagedBy   = "terraform"
    Stack       = "platform"
  }

  # SSM layout (shared with the pipelines and the instances)
  ssm_prefix        = "/${var.project}/${var.environment}"
  config_ssm_path   = "${local.ssm_prefix}/app"        # app configuration + secrets
  ami_ssm_parameter = "${local.ssm_prefix}/api/ami_id" # written by the backend pipeline
}

data "terraform_remote_state" "foundation" {
  backend = "s3"
  config = {
    bucket = "streamly-tfstate-986281582021"
    key    = "envs/dev/foundation.tfstate"
    region = "ap-south-1"
  }
}

data "terraform_remote_state" "data" {
  backend = "s3"
  config = {
    bucket = "streamly-tfstate-986281582021"
    key    = "envs/dev/data.tfstate"
    region = "ap-south-1"
  }
}

locals {
  foundation    = data.terraform_remote_state.foundation.outputs
  db            = data.terraform_remote_state.data.outputs
  app_domain    = local.foundation.domain_name # streamlyhub.click
  origin_domain = "origin.${local.app_domain}" # CloudFront -> ALB, HTTPS
}

# Shared secret between CloudFront and the ALB (see modules/alb). Not a user
# credential: it only proves "this request came through our distribution".
resource "random_password" "origin_verify" {
  length  = 40
  special = false
}

# Outbound internet for the private subnets (VPC itself: foundation stack).
module "nat" {
  source = "../../../modules/nat"

  name                    = local.name
  public_subnet_ids       = local.foundation.public_subnet_ids
  private_route_table_ids = local.foundation.private_route_table_ids
  eip_allocation_ids      = [local.foundation.nat_eip_allocation_id]
  single_nat_gateway      = true # dev: one NAT to save cost; prod: one per AZ
}

module "alb" {
  source = "../../../modules/alb"

  name                       = local.name
  vpc_id                     = local.foundation.vpc_id
  public_subnet_ids          = local.foundation.public_subnet_ids
  origin_verify_header_value = random_password.origin_verify.result
  certificate_arn            = local.foundation.origin_certificate_arn
}

module "compute" {
  source = "../../../modules/compute"

  name                  = local.name
  vpc_id                = local.foundation.vpc_id
  private_subnet_ids    = local.foundation.private_subnet_ids
  alb_security_group_id = module.alb.alb_security_group_id
  target_group_arn      = module.alb.target_group_arn

  instance_type    = var.instance_type
  min_size         = var.asg_min_size
  max_size         = var.asg_max_size
  desired_capacity = var.asg_desired_capacity

  cpu_target_percent  = var.cpu_target_percent
  cpu_credits         = var.cpu_credits
  detailed_monitoring = var.detailed_monitoring

  ami_ssm_parameter = local.ami_ssm_parameter
  config_ssm_path   = local.config_ssm_path
  media_bucket_arn  = local.foundation.media_bucket_arn
  log_group_arns    = [local.foundation.api_log_group_arn, local.foundation.system_log_group_arn]

  # Database access: membership of the data stack's db-clients group, and read
  # access to the RDS-managed credentials secret.
  extra_security_group_ids = [local.db.db_client_security_group_id]
  readable_secret_arns     = [local.db.db_master_secret_arn]
  tags                     = local.tags

  # The app must be configured, and able to leave the VPC, before the first
  # instance boots (it fetches its config and secrets through the NAT at startup).
  depends_on = [aws_ssm_parameter.app_config, module.nat]
}

module "cdn" {
  source = "../../../modules/cdn"

  name                            = local.name
  web_bucket_name                 = local.foundation.web_bucket_name
  web_bucket_arn                  = local.foundation.web_bucket_arn
  web_bucket_regional_domain_name = local.foundation.web_bucket_regional_domain_name
  # From the DNS record itself (not the plain name), so CloudFront is created
  # only after origin.<domain> exists: it verifies the ALB's certificate by that
  # name. Deliberately NOT a module-level depends_on: that would defer every data
  # source inside the module (the managed cache policies) to apply time and
  # break the plan ("Provider produced inconsistent final plan").
  origin_domain_name         = trimsuffix(aws_route53_record.origin.fqdn, ".")
  aliases                    = [local.foundation.domain_name]
  acm_certificate_arn        = local.foundation.cdn_certificate_arn
  origin_verify_header_value = random_password.origin_verify.result
}
