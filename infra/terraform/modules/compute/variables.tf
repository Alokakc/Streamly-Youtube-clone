variable "name" {
  description = "Name prefix, e.g. \"streamly-dev\"."
  type        = string
}

variable "vpc_id" {
  type = string
}

variable "private_subnet_ids" {
  description = "Instances run here, without public IPs."
  type        = list(string)
}

variable "alb_security_group_id" {
  type = string
}

variable "target_group_arn" {
  type = string
}

variable "app_port" {
  type    = number
  default = 5001
}

variable "instance_type" {
  type    = string
  default = "t3.micro" # free-tier eligible
}

variable "min_size" {
  type    = number
  default = 1
}

variable "max_size" {
  type    = number
  default = 3
}

variable "desired_capacity" {
  type    = number
  default = 1
}

variable "cpu_target_percent" {
  description = "Average CPU the scaling policy aims for."
  type        = number
  default     = 60
}

variable "cpu_credits" {
  description = "t3 CPU credit mode: standard (throttle, no extra cost) or unlimited (no throttling, surplus billed)."
  type        = string
  default     = "standard"

  validation {
    condition     = contains(["standard", "unlimited"], var.cpu_credits)
    error_message = "cpu_credits must be standard or unlimited."
  }
}

variable "detailed_monitoring" {
  description = "Publish EC2 metrics every minute instead of every 5 minutes (small extra cost)."
  type        = bool
  default     = false
}

variable "ami_ssm_parameter" {
  description = "SSM parameter holding the current golden AMI id (written by the backend pipeline)."
  type        = string
}

variable "config_ssm_path" {
  description = "SSM path with the app's configuration and secrets, e.g. /streamly/dev/app."
  type        = string
}

variable "media_bucket_arn" {
  type = string
}

variable "extra_security_group_ids" {
  description = "More security groups for the instances, e.g. one that grants database access."
  type        = list(string)
  default     = []
}

variable "readable_secret_arns" {
  description = "Secrets Manager secrets the app may read (GetSecretValue)."
  type        = list(string)
  default     = []
}

variable "tags" {
  description = "Tags for instances and volumes (default_tags don't reach resources launched by the ASG)."
  type        = map(string)
  default     = {}
}

variable "log_group_arns" {
  description = "CloudWatch log groups the instances' CloudWatch agent may write to."
  type        = list(string)
  default     = []
}

variable "agent_metrics_namespace" {
  description = "Namespace of the CloudWatch agent's metrics (memory, disk); must match the Ansible role."
  type        = string
  default     = "Streamly/Agent"
}
