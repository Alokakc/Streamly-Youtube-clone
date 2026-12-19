variable "aws_region" {
  description = "AWS region for all resources."
  type        = string
  default     = "ap-south-1" # Mumbai
}

variable "project" {
  description = "Name used in resource names and tags."
  type        = string
  default     = "streamly"
}

variable "environment" {
  description = "Environment name, used in tags."
  type        = string
  default     = "dev"
}

variable "cors_allowed_origins" {
  description = <<-EOT
    Origins allowed to upload to / play from the media bucket in the browser.
    The CloudFront domain is created (and recreated) by the platform stack, so
    it's allowed with S3's single-wildcard form instead of a fixed name. CORS
    isn't access control here: every request still needs a pre-signed URL.
  EOT
  type        = list(string)
  default     = ["http://localhost:5173", "https://*.cloudfront.net"]
}
