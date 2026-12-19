# An IAM user for the API server while it runs on your laptop.
# It can only read, write and delete objects in the media bucket — nothing else.
#
# On AWS the API runs with an EC2 instance role instead, so no access keys
# exist on the servers. This user is for local development only.

resource "aws_iam_user" "local_dev" {
  name = "${var.project}-local-dev"
}

data "aws_iam_policy_document" "media_objects" {
  statement {
    sid       = "MediaObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${module.storage.media_bucket_arn}/*"]
  }
}

resource "aws_iam_user_policy" "local_dev_media" {
  name   = "media-objects"
  user   = aws_iam_user.local_dev.name
  policy = data.aws_iam_policy_document.media_objects.json
}

# The secret key ends up in the state, which is why the state lives in an
# encrypted, private, HTTPS-only bucket and is never committed.
resource "aws_iam_access_key" "local_dev" {
  user = aws_iam_user.local_dev.name
}
