output "alb_dns_name" {
  description = "Origin domain for CloudFront. Direct requests get 403."
  value       = aws_lb.this.dns_name
}

output "alb_arn_suffix" {
  value = aws_lb.this.arn_suffix
}

output "alb_security_group_id" {
  value = aws_security_group.alb.id
}

output "target_group_arn" {
  value = aws_lb_target_group.api.arn
}

output "alb_zone_id" {
  description = "Route 53 zone id of the ALB, for alias records."
  value       = aws_lb.this.zone_id
}

output "target_group_arn_suffix" {
  description = "For CloudWatch metrics of the target group (TargetGroup dimension)."
  value       = aws_lb_target_group.api.arn_suffix
}
