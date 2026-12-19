variable "name" {
  type = string
}

variable "web_bucket_name" {
  type = string
}

variable "web_bucket_arn" {
  type = string
}

variable "web_bucket_regional_domain_name" {
  type = string
}

variable "alb_dns_name" {
  type = string
}

variable "origin_verify_header_name" {
  type    = string
  default = "X-Origin-Verify"
}

variable "origin_verify_header_value" {
  type      = string
  sensitive = true
}

variable "price_class" {
  description = "PriceClass_200 includes edge locations in India; PriceClass_100 is North America/Europe only."
  type        = string
  default     = "PriceClass_200"
}
