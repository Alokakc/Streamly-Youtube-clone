output "app_url" {
  description = "Open this in the browser."
  value       = "https://${local.app_domain}"
}

output "cloudfront_domain_name" {
  description = "The distribution's own name (also works, but the app's URL is app_url)."
  value       = module.cdn.domain_name
}

output "cloudfront_distribution_id" {
  value = module.cdn.distribution_id
}

output "alb_dns_name" {
  description = "Direct requests must get 403 (only CloudFront is allowed)."
  value       = module.alb.alb_dns_name
}

output "asg_name" {
  value = module.compute.asg_name
}

output "vpc_id" {
  value = local.foundation.vpc_id
}

output "dashboard_url" {
  description = "CloudWatch dashboard of the running platform."
  value       = local.dashboard_url
}
