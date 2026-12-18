# Videos and thumbnails. The browser uploads and plays files with short-lived
# pre-signed URLs from the API, so the bucket itself stays completely private.

resource "aws_s3_bucket" "media" {
  # Bucket names are global across all of AWS; the account id keeps it unique.
  bucket = "${var.project}-media-${data.aws_caller_identity.current.account_id}"

  # Lets `terraform destroy` delete the bucket even when it still has videos in it,
  # so the whole project can be torn down in one command.
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket = aws_s3_bucket.media.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    object_ownership = "BucketOwnerEnforced" # ACLs off; access is controlled by IAM only
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Without this, the browser blocks the PUT (upload) and GET (playback) requests
# that go straight from the React app to S3.
resource "aws_s3_bucket_cors_configuration" "media" {
  bucket = aws_s3_bucket.media.id

  cors_rule {
    allowed_methods = ["GET", "PUT"]
    allowed_origins = var.cors_allowed_origins
    allowed_headers = ["*"]
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}
