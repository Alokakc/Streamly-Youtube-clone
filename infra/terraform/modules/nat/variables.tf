variable "name" {
  description = "Name prefix, e.g. \"streamly-dev\"."
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnets (one NAT Gateway goes into the first, or one into each)."
  type        = list(string)
}

variable "private_route_table_ids" {
  description = "Route tables that get the 0.0.0.0/0 route to the NAT."
  type        = list(string)
}

variable "eip_allocation_ids" {
  description = <<-EOT
    Long-lived Elastic IPs (foundation stack), one per NAT Gateway, so the
    servers' outbound IP survives platform rebuilds (allowlists never change).
  EOT
  type        = list(string)
}

variable "single_nat_gateway" {
  description = <<-EOT
    true: one NAT Gateway shared by all private subnets (cheaper).
    false: one per AZ (production: an AZ outage doesn't cut the others off).
  EOT
  type        = bool
  default     = true

  validation {
    condition     = var.single_nat_gateway || length(var.eip_allocation_ids) == length(var.public_subnet_ids)
    error_message = "One NAT per AZ needs one Elastic IP per public subnet."
  }
}
