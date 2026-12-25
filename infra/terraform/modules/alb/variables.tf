variable "name" {
  description = "Name prefix, e.g. \"streamly-dev\". ALB names are limited to 32 characters."
  type        = string
}

variable "vpc_id" {
  type = string
}

variable "public_subnet_ids" {
  description = "At least two public subnets in different AZs."
  type        = list(string)
}

variable "app_port" {
  description = "Port the API listens on inside the instances."
  type        = number
  default     = 5001
}

variable "origin_verify_header_name" {
  description = "Secret header CloudFront adds to every request."
  type        = string
  default     = "X-Origin-Verify"
}

variable "origin_verify_header_value" {
  description = "Value of the secret header. Requests without it get 403."
  type        = string
  sensitive   = true
}

variable "certificate_arn" {
  description = "ACM certificate (same region as the ALB) for the name CloudFront uses to reach it."
  type        = string
}
