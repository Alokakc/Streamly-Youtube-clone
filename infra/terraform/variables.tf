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

variable "cors_allowed_origins" {
  description = "Web origins allowed to upload to / play from the bucket directly in the browser."
  type        = list(string)
  default     = ["http://localhost:5173"]
}
