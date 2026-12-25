output "domain_name" {
  description = "The distribution's own address, e.g. d1abc2xyz.cloudfront.net (the app uses the alias)."
  value       = aws_cloudfront_distribution.this.domain_name
}

output "hosted_zone_id" {
  description = "Route 53 zone id of CloudFront, for alias records."
  value       = aws_cloudfront_distribution.this.hosted_zone_id
}

output "distribution_id" {
  value = aws_cloudfront_distribution.this.id
}
