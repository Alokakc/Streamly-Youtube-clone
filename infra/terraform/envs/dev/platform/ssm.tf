# Non-secret configuration, read by every API instance at boot
# (/usr/local/bin/streamly-fetch-config turns the path into an env file).
#
# The SECRETS are NOT managed here, so they never appear in Terraform state or
# code:
#   /streamly/dev/app/ACCESS_TOKEN_SECRET   SecureString, written once with
#                                           scripts/put-app-secrets.sh
#   database user + password                RDS-managed Secrets Manager secret
#                                           (DB_SECRET_ARN below), read at boot
# (/streamly/dev/app/MONGO is no longer used; it is deleted in the clean-up phase.)

locals {
  app_config = {
    NODE_ENV            = "production"
    PORT                = "5001"
    AWS_REGION          = var.aws_region
    S3_BUCKET_NAME      = local.foundation.media_bucket_name
    CLIENT_URL          = "https://${local.app_domain}"
    FIREBASE_PROJECT_ID = var.firebase_project_id

    # PostgreSQL (data stack). The password is NOT here: the server reads it
    # from the RDS-managed Secrets Manager secret named by DB_SECRET_ARN.
    DB_HOST       = local.db.db_address
    DB_PORT       = tostring(local.db.db_port)
    DB_NAME       = local.db.db_name
    DB_SECRET_ARN = local.db.db_master_secret_arn
  }

  # Values the pipelines need (bucket to upload to, ASG to refresh, URL to test).
  deploy_info = {
    web_bucket      = local.foundation.web_bucket_name
    distribution_id = module.cdn.distribution_id
    app_url         = "https://${local.app_domain}"
    asg_name        = "${local.name}-api"
  }
}

resource "aws_ssm_parameter" "app_config" {
  for_each = local.app_config

  name  = "${local.config_ssm_path}/${each.key}"
  type  = "String"
  value = each.value
}

resource "aws_ssm_parameter" "deploy_info" {
  for_each = local.deploy_info

  name  = "${local.ssm_prefix}/deploy/${each.key}"
  type  = "String"
  value = each.value
}
