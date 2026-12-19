variable "name_prefix" {
  description = "Prefix for bucket names, e.g. \"streamly\". The AWS account id is appended to keep names globally unique."
  type        = string
}

variable "cors_allowed_origins" {
  description = "Web origins (scheme://host[:port]) that may upload to and play from the media bucket in the browser."
  type        = list(string)

  validation {
    condition     = length(var.cors_allowed_origins) > 0
    error_message = "At least one origin is needed, otherwise browsers can't upload or play videos."
  }
}

variable "force_destroy" {
  description = "Allow `terraform destroy` to delete the media bucket even if it still contains videos."
  type        = bool
  default     = true
}
