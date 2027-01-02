output "aws_region" {
  value = var.aws_region
}

# Read by the platform stack (terraform_remote_state) and by the pipelines.
output "media_bucket_name" {
  value = module.storage.media_bucket_name
}

output "media_bucket_arn" {
  value = module.storage.media_bucket_arn
}

output "web_bucket_name" {
  value = module.storage.web_bucket_name
}

output "web_bucket_arn" {
  value = module.storage.web_bucket_arn
}

output "web_bucket_regional_domain_name" {
  value = module.storage.web_bucket_regional_domain_name
}

# Local development only (server/.env).
output "s3_bucket_name" {
  value = module.storage.media_bucket_name
}

output "local_dev_access_key_id" {
  value = aws_iam_access_key.local_dev.id
}

output "local_dev_secret_access_key" {
  value     = aws_iam_access_key.local_dev.secret
  sensitive = true # read with `terraform output -raw local_dev_secret_access_key`
}

output "nat_eip_allocation_id" {
  value = aws_eip.nat.allocation_id
}

output "nat_public_ip" {
  description = "Fixed outbound IP of the API servers (for third-party allowlists)."
  value       = aws_eip.nat.public_ip
}

# Domain and certificates (read by the platform stack).
output "domain_name" {
  value = var.domain_name
}

output "route53_zone_id" {
  value = data.aws_route53_zone.main.zone_id
}

output "cdn_certificate_arn" {
  description = "us-east-1 certificate for CloudFront (apex + wildcard), validated."
  value       = aws_acm_certificate_validation.cdn.certificate_arn
}

output "origin_certificate_arn" {
  description = "Certificate for origin.<domain> on the ALB, validated."
  value       = aws_acm_certificate_validation.origin.certificate_arn
}

# ---------- Network (used by the data and platform stacks) ----------

output "vpc_id" {
  value = module.network.vpc_id
}

output "vpc_cidr" {
  value = module.network.vpc_cidr
}

output "public_subnet_ids" {
  value = module.network.public_subnet_ids
}

output "private_subnet_ids" {
  value = module.network.private_subnet_ids
}

output "private_route_table_ids" {
  value = module.network.private_route_table_ids
}

output "database_subnet_ids" {
  value = module.network.database_subnet_ids
}

output "alerts_topic_arn" {
  description = "SNS topic (email) for alarms in this region."
  value       = aws_sns_topic.alerts.arn
}

output "alerts_topic_arn_us_east_1" {
  description = "SNS topic (email) for alarms on global services (Route 53 health checks)."
  value       = aws_sns_topic.alerts_us_east_1.arn
}

output "api_log_group_name" {
  value = aws_cloudwatch_log_group.api.name
}

output "api_log_group_arn" {
  value = aws_cloudwatch_log_group.api.arn
}

output "system_log_group_arn" {
  value = aws_cloudwatch_log_group.system.arn
}

output "alert_email_configured" {
  description = "false until scripts/put-alert-email.sh has been run (then apply again)."
  value       = local.has_alert_email
}
