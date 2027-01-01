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

variable "instance_type" {
  type    = string
  default = "t3.micro"
}

variable "asg_min_size" {
  type    = number
  default = 2 # one per AZ: survives an AZ or instance failure without downtime
}

variable "asg_max_size" {
  type    = number
  default = 4
}

variable "asg_desired_capacity" {
  type    = number
  default = 2
}

# ---- Scaling behaviour ----------------------------------------------------
# TEMPORARY values for the autoscaling load test (2026-12). Normal values:
#   cpu_target_percent = 60, cpu_credits = "standard", detailed_monitoring = false
# Why: Node.js uses one core of a 2-vCPU t3.micro, so average CPU tops out near
# 50% and a 60% target can never be reached; "standard" credits would throttle
# a fresh instance to 10%; 5-minute metrics make scaling take ~15 minutes.

variable "cpu_target_percent" {
  description = "Target tracking: add/remove instances to keep average CPU here (the load test used 30)."
  type        = number
  default     = 60
}

variable "cpu_credits" {
  description = "T-instance CPU credits: standard never costs extra (the load test used unlimited)."
  type        = string
  default     = "standard"
}

variable "detailed_monitoring" {
  description = "1-minute EC2 metrics (paid); 5-minute basic metrics are enough outside load tests."
  type        = bool
  default     = false
}
