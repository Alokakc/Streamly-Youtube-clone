variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "project" {
  type    = string
  default = "streamly"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "deletion_protection" {
  description = "Final teardown only: set to false, apply, then destroy (two deliberate steps)."
  type        = bool
  default     = true
}

variable "cognito_domain_prefix" {
  description = "Cognito login pages at https://<prefix>.auth.<region>.amazoncognito.com (unique per region)."
  type        = string
  default     = "streamlyhub"
}

variable "enable_google_sign_in" {
  description = "Adds \"Continue with Google\". Needs the Google OAuth client in SSM first (scripts/put-google-oauth.sh)."
  type        = bool
  default     = true
}
