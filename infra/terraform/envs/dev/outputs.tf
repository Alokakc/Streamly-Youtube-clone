output "aws_region" {
  value = var.aws_region
}

output "nat_public_ips" {
  description = "Add these to MongoDB Atlas Network Access (instead of 0.0.0.0/0)."
  value       = module.network.nat_public_ips
}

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
