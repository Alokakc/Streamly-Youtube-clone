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
  description = "Environment name, used in tags (and later in resource names)."
  type        = string
  default     = "dev"
}

variable "cors_allowed_origins" {
  description = "Origins allowed to upload to / play from the media bucket. The CloudFront URL is added once it exists."
  type        = list(string)
  default     = ["http://localhost:5173"]
}
