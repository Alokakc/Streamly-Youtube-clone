# An IAM user for the API server while it runs on your laptop.
# It can only read, write and delete objects in the media bucket — nothing else.
#
# When the API runs on EC2 later, it uses an instance role instead, so no
# access keys ever exist on the server. This user is for local development only.

resource "aws_iam_user" "local_dev" {
  name = "${var.project}-local-dev"
}

data "aws_iam_policy_document" "media_objects" {
  statement {
    sid       = "MediaObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.media.arn}/*"]
  }
}

resource "aws_iam_user_policy" "local_dev_media" {
  name   = "media-objects"
  user   = aws_iam_user.local_dev.name
  policy = data.aws_iam_policy_document.media_objects.json
}

# Note: the secret key is stored in terraform.tfstate, which is why the state
# file is git-ignored and must never be committed.
resource "aws_iam_access_key" "local_dev" {
  user = aws_iam_user.local_dev.name
}
