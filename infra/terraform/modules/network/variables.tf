variable "name" {
  description = "Name prefix for all network resources, e.g. \"streamly-dev\"."
  type        = string
}

variable "vpc_cidr" {
  description = "Address range of the VPC."
  type        = string
  default     = "10.20.0.0/16"

  validation {
    condition     = can(cidrnetmask(var.vpc_cidr))
    error_message = "vpc_cidr must be a valid CIDR block, e.g. 10.20.0.0/16."
  }
}

variable "az_count" {
  description = "Number of Availability Zones. An Application Load Balancer needs at least 2."
  type        = number
  default     = 2

  validation {
    condition     = var.az_count >= 2 && var.az_count <= 3
    error_message = "Use 2 or 3 AZs (the ALB requires at least 2)."
  }
}

variable "nat_eip_allocation_ids" {
  description = <<-EOT
    Existing Elastic IP allocation ids for the NAT Gateway(s), one per NAT.
    Pass long-lived EIPs (from the foundation stack) so the outbound IP stays the
    same across platform rebuilds, e.g. for the MongoDB Atlas allowlist.
    Empty: the module creates its own EIPs.
  EOT
  type        = list(string)
  default     = []
}

variable "single_nat_gateway" {
  description = <<-EOT
    true: one NAT Gateway shared by all private subnets (cheaper, ~$1.35/day).
    false: one NAT Gateway per AZ (production: an AZ outage doesn't cut the others off).
  EOT
  type        = bool
  default     = true
}
