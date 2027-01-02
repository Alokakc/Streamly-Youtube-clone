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
    Origins allowed to upload to / play from the media bucket in the browser:
    the app's domain and local development. CORS isn't access control here:
    every request still needs a pre-signed URL.
  EOT
  type        = list(string)
  default     = ["http://localhost:5173", "https://streamlyhub.click"]
}

variable "domain_name" {
  description = "The app's domain, registered in Route 53 (hosted zone created by the registrar)."
  type        = string
  default     = "streamlyhub.click"
}

variable "monthly_budget_usd" {
  description = "Monthly cost alert (USD, before credits): emails at 50/80/100% and when the forecast passes 100%."
  type        = number
  default     = 50
}

variable "log_retention_days" {
  description = "How long CloudWatch keeps the servers' logs."
  type        = number
  default     = 14
}
