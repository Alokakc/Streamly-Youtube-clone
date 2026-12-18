output "aws_region" {
  value = var.aws_region
}

output "s3_bucket_name" {
  value = aws_s3_bucket.media.bucket
}

output "local_dev_access_key_id" {
  value = aws_iam_access_key.local_dev.id
}

output "local_dev_secret_access_key" {
  value     = aws_iam_access_key.local_dev.secret
  sensitive = true # hidden in normal output; read with `terraform output -raw local_dev_secret_access_key`
}
