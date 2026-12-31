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
