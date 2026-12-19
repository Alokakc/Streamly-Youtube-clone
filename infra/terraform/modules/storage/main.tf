# Media bucket: videos and thumbnails. The browser uploads and plays files with
# short-lived pre-signed URLs from the API, so the bucket itself stays private.

data "aws_caller_identity" "current" {}

resource "aws_s3_bucket" "media" {
  bucket        = "${var.name_prefix}-media-${data.aws_caller_identity.current.account_id}"
  force_destroy = var.force_destroy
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
    object_ownership = "BucketOwnerEnforced" # ACLs off; access only through IAM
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

# Without this the browser blocks the direct PUT (upload) and GET (playback) to S3.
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

# ---------- Web bucket: the built React app (index.html + hashed assets) ----------
# Private. Only CloudFront can read it (Origin Access Control); the bucket
# policy that allows that lives in the platform stack, next to the distribution.

resource "aws_s3_bucket" "web" {
  bucket        = "${var.name_prefix}-web-${data.aws_caller_identity.current.account_id}"
  force_destroy = var.force_destroy
}

resource "aws_s3_bucket_public_access_block" "web" {
  bucket = aws_s3_bucket.web.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "web" {
  bucket = aws_s3_bucket.web.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "web" {
  bucket = aws_s3_bucket.web.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Unfinished multipart uploads leave invisible, billed parts behind. This rule
# only removes those parts, never a completed object, so it is safe on both buckets.
resource "aws_s3_bucket_lifecycle_configuration" "abort_incomplete_uploads" {
  for_each = {
    media = aws_s3_bucket.media.id
    web   = aws_s3_bucket.web.id
  }
  bucket = each.value

  rule {
    id     = "abort-incomplete-uploads"
    status = "Enabled"
    filter {}

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }
}

# No lifecycle expiry on assets/: S3 counts days from upload, so a rule would also
# delete the LIVE files if nobody deployed for a while. Old hashed assets are
# pruned by the frontend pipeline instead (only files not in the current build).
