# Refactoring record: these resources were created when all Terraform code lived
# in infra/terraform/. `moved` tells Terraform "same object, new address", so the
# existing bucket is kept instead of being destroyed and recreated.
# These blocks can be deleted once every state has been migrated (it has: dev only).

moved {
  from = aws_s3_bucket.media
  to   = module.storage.aws_s3_bucket.media
}

moved {
  from = aws_s3_bucket_public_access_block.media
  to   = module.storage.aws_s3_bucket_public_access_block.media
}

moved {
  from = aws_s3_bucket_ownership_controls.media
  to   = module.storage.aws_s3_bucket_ownership_controls.media
}

moved {
  from = aws_s3_bucket_server_side_encryption_configuration.media
  to   = module.storage.aws_s3_bucket_server_side_encryption_configuration.media
}

moved {
  from = aws_s3_bucket_cors_configuration.media
  to   = module.storage.aws_s3_bucket_cors_configuration.media
}
