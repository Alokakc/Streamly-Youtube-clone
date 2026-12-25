# PLATFORM stack (dev): everything that costs money by the hour. Built for a
# working session, destroyed afterwards. Uses the long-lived resources of the
# foundation stack (buckets, NAT IP) through its remote state.
#
#   Browser ─HTTPS─▶ streamlyhub.click (CloudFront) ─┬─ /api/* ─HTTPS─▶ origin.streamlyhub.click (ALB, public subnets)
#                                                      │                 ─▶ ASG (private subnets) ─NAT─▶ Atlas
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

locals {
  foundation    = data.terraform_remote_state.foundation.outputs
  app_domain    = local.foundation.domain_name # streamlyhub.click
  origin_domain = "origin.${local.app_domain}" # CloudFront -> ALB, HTTPS
}

# Shared secret between CloudFront and the ALB (see modules/alb). Not a user
# credential: it only proves "this request came through our distribution".
resource "random_password" "origin_verify" {
  length  = 40
  special = false
}

module "network" {
  source = "../../../modules/network"

  name                   = local.name
  vpc_cidr               = "10.20.0.0/16"
  az_count               = 2
  single_nat_gateway     = true # dev: one NAT to save cost; prod: one per AZ
  nat_eip_allocation_ids = [local.foundation.nat_eip_allocation_id]
}

module "alb" {
  source = "../../../modules/alb"

  name                       = local.name
  vpc_id                     = module.network.vpc_id
  public_subnet_ids          = module.network.public_subnet_ids
  origin_verify_header_value = random_password.origin_verify.result
  certificate_arn            = local.foundation.origin_certificate_arn
}

module "compute" {
  source = "../../../modules/compute"

  name                  = local.name
  vpc_id                = module.network.vpc_id
  private_subnet_ids    = module.network.private_subnet_ids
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
  tags              = local.tags

  # The app must be configured before the first instance boots.
  depends_on = [aws_ssm_parameter.app_config]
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
