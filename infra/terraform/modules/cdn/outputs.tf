output "domain_name" {
  description = "Public address of the app, e.g. d1abc2xyz.cloudfront.net."
  value       = aws_cloudfront_distribution.this.domain_name
}

output "distribution_id" {
  value = aws_cloudfront_distribution.this.id
}
