# Keeps the database stopped between working sessions. AWS restarts a stopped
# instance after 7 days; this stops it again unless the platform is running.
# Event-driven, no polling: EventBridge "DB instance started" -> Lambda.
# Cost: zero in practice (a few invocations a month, inside the free tier).

locals {
  auto_stop_name  = "${local.name}-db-auto-stop"
  platform_marker = "/${var.project}/${var.environment}/deploy/asg_name" # exists only while the platform is up
}

data "aws_caller_identity" "current" {}

data "archive_file" "auto_stop" {
  type        = "zip"
  source_file = "${path.module}/lambda/auto_stop.py"
  output_path = "${path.module}/.build/auto_stop.zip"
  # Same permission bits on Windows and Linux, so the zip (and its hash) is
  # identical wherever Terraform runs: no phantom "Lambda changed" in plans.
  output_file_mode = "0644"
}

resource "aws_cloudwatch_log_group" "auto_stop" {
  name              = "/aws/lambda/${local.auto_stop_name}"
  retention_in_days = 14
}

data "aws_iam_policy_document" "auto_stop_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "auto_stop" {
  name               = local.auto_stop_name
  assume_role_policy = data.aws_iam_policy_document.auto_stop_assume.json
}

data "aws_iam_policy_document" "auto_stop" {
  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.auto_stop.arn}:*"]
  }
  statement {
    sid       = "StopThisDatabaseOnly"
    actions   = ["rds:DescribeDBInstances", "rds:StopDBInstance"]
    resources = [module.database.instance_arn]
  }
  statement {
    sid       = "ReadEvents" # DescribeEvents doesn't support resource-level permissions
    actions   = ["rds:DescribeEvents"]
    resources = ["*"]
  }
  statement {
    sid       = "IsPlatformUp"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter${local.platform_marker}"]
  }
}

resource "aws_iam_role_policy" "auto_stop" {
  name   = "auto-stop"
  role   = aws_iam_role.auto_stop.id
  policy = data.aws_iam_policy_document.auto_stop.json
}

resource "aws_lambda_function" "auto_stop" {
  function_name    = local.auto_stop_name
  description      = "Stops ${module.database.instance_id} again after AWS's automatic 7-day restart"
  role             = aws_iam_role.auto_stop.arn
  runtime          = "python3.13"
  handler          = "auto_stop.handler"
  filename         = data.archive_file.auto_stop.output_path
  source_code_hash = data.archive_file.auto_stop.output_base64sha256
  timeout          = 30
  memory_size      = 128
  # No reserved concurrency: new accounts have a limit of 10 concurrent
  # executions and AWS keeps 10 unreserved, so nothing can be reserved. Not
  # needed anyway: it runs once per "started" event and stopping is idempotent.

  environment {
    variables = {
      DB_INSTANCE_ID            = module.database.instance_id
      PLATFORM_MARKER_PARAMETER = local.platform_marker
    }
  }

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.auto_stop.name
  }

  depends_on = [aws_iam_role_policy.auto_stop]
}

resource "aws_cloudwatch_event_rule" "db_started" {
  name        = "${local.name}-db-started"
  description = "${module.database.instance_id} finished starting"

  event_pattern = jsonencode({
    source        = ["aws.rds"]
    "detail-type" = ["RDS DB Instance Event"]
    detail = {
      EventID          = ["RDS-EVENT-0088"]
      SourceIdentifier = [module.database.instance_id]
    }
  })
}

resource "aws_cloudwatch_event_target" "auto_stop" {
  rule = aws_cloudwatch_event_rule.db_started.name
  arn  = aws_lambda_function.auto_stop.arn
}

resource "aws_lambda_permission" "events" {
  statement_id  = "AllowEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.auto_stop.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.db_started.arn
}
