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

variable "origin_domain_name" {
  description = "Name CloudFront uses to reach the ALB over HTTPS (DNS record + ALB certificate), e.g. origin.example.com."
  type        = string
}

variable "aliases" {
  description = "Domain names the distribution answers to, e.g. [\"example.com\"]."
  type        = list(string)
}

variable "acm_certificate_arn" {
  description = "ACM certificate in us-east-1 covering every alias."
  type        = string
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
