variable "name" {
  description = "Identifier and name prefix, e.g. \"streamly-dev\"."
  type        = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "Database subnets in at least two AZs (an RDS subnet group requires two)."
  type        = list(string)

  validation {
    condition     = length(var.subnet_ids) >= 2
    error_message = "RDS needs subnets in at least two Availability Zones."
  }
}

variable "engine_version" {
  description = "PostgreSQL major version, e.g. \"18\"."
  type        = string
  default     = "18"
}

variable "parameter_group_family" {
  description = "Must match the major version, e.g. postgres18."
  type        = string
  default     = "postgres18"
}

variable "instance_class" {
  description = "db.t4g.micro: 2 vCPU (burstable), 1 GiB, Graviton; the cheapest class."
  type        = string
  default     = "db.t4g.micro"
}

variable "allocated_storage_gb" {
  description = "gp3 starts at 20 GiB."
  type        = number
  default     = 20
}

variable "db_name" {
  type    = string
  default = "streamly"
}

variable "master_username" {
  description = "Admin user. The app gets its own, less privileged user later."
  type        = string
  default     = "streamly_admin"
}

variable "multi_az" {
  description = "Standby in a second AZ with automatic failover (doubles the cost). Production: true."
  type        = bool
  default     = false
}

variable "backup_retention_days" {
  type    = number
  default = 7
}

variable "log_retention_days" {
  type    = number
  default = 7
}

variable "apply_immediately" {
  description = "Apply changes now instead of in the maintenance window. Fine for dev; production: false."
  type        = bool
  default     = true
}

variable "deletion_protection" {
  description = "Blocks deleting the database. Set to false (and apply) only for the final teardown."
  type        = bool
  default     = true
}
