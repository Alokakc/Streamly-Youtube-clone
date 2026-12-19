output "aws_region" {
  value = var.aws_region
}

# Read by the platform stack (terraform_remote_state) and by the pipelines.
output "media_bucket_name" {
  value = module.storage.media_bucket_name
}

output "media_bucket_arn" {
  value = module.storage.media_bucket_arn
}

output "web_bucket_name" {
  value = module.storage.web_bucket_name
}

output "web_bucket_arn" {
  value = module.storage.web_bucket_arn
}

output "web_bucket_regional_domain_name" {
  value = module.storage.web_bucket_regional_domain_name
}

# Local development only (server/.env).
output "s3_bucket_name" {
  value = module.storage.media_bucket_name
}

output "local_dev_access_key_id" {
  value = aws_iam_access_key.local_dev.id
}

output "local_dev_secret_access_key" {
  value     = aws_iam_access_key.local_dev.secret
  sensitive = true # read with `terraform output -raw local_dev_secret_access_key`
}

output "nat_eip_allocation_id" {
  value = aws_eip.nat.allocation_id
}

output "nat_public_ip" {
  description = "Add this IP (alone) to MongoDB Atlas -> Network Access."
  value       = aws_eip.nat.public_ip
}
