# MONITORING basics that must exist all the time, even while the platform is
# down: where alerts go (SNS -> email), the cost alert, and the log groups.
# The alarms themselves live with what they watch (data and platform stacks).

data "aws_caller_identity" "current" {}

locals {
  alerts_name = "${var.project}-${var.environment}-alerts"
  ops_ssm     = "/${var.project}/${var.environment}/ops"
}

# The alert email address is not in git: scripts/put-alert-email.sh stores it
# in SSM. Until it exists, the topics are created without a subscriber.
data "aws_ssm_parameters_by_path" "ops" {
  path = local.ops_ssm
}

locals {
  # Decided from the parameter's name: its value is marked sensitive, and
  # Terraform can't base `count` on a sensitive value.
  has_alert_email = contains(data.aws_ssm_parameters_by_path.ops.names, "${local.ops_ssm}/alert_email")
  alert_email = local.has_alert_email ? data.aws_ssm_parameters_by_path.ops.values[
    index(data.aws_ssm_parameters_by_path.ops.names, "${local.ops_ssm}/alert_email")
  ] : ""
}

# ---------- Alert topics ----------
# Alarms can only notify a topic in their own region. Most are in ap-south-1;
# the public uptime check is a Route 53 health check, whose metrics only exist
# in us-east-1, so its alarm needs a topic there too.
# Not encrypted: CloudWatch alarms can't publish to a topic encrypted with the
# AWS-managed SNS key, and alerts hold no secrets (ARCHITECTURE.md §9).

resource "aws_sns_topic" "alerts" {
  name = local.alerts_name
}

resource "aws_sns_topic" "alerts_us_east_1" {
  provider = aws.us_east_1
  name     = local.alerts_name
}

# Who may publish: CloudWatch alarms of this account, and AWS Budgets.
data "aws_iam_policy_document" "alerts_publish" {
  for_each = {
    main      = aws_sns_topic.alerts.arn
    us_east_1 = aws_sns_topic.alerts_us_east_1.arn
  }

  statement {
    sid       = "CloudWatchAlarms"
    actions   = ["sns:Publish"]
    resources = [each.value]
    principals {
      type        = "Service"
      identifiers = ["cloudwatch.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }

  statement {
    sid       = "Budgets"
    actions   = ["sns:Publish"]
    resources = [each.value]
    principals {
      type        = "Service"
      identifiers = ["budgets.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_sns_topic_policy" "alerts" {
  arn    = aws_sns_topic.alerts.arn
  policy = data.aws_iam_policy_document.alerts_publish["main"].json
}

resource "aws_sns_topic_policy" "alerts_us_east_1" {
  provider = aws.us_east_1
  arn      = aws_sns_topic.alerts_us_east_1.arn
  policy   = data.aws_iam_policy_document.alerts_publish["us_east_1"].json
}

# AWS emails a "Confirm subscription" link; alerts arrive only after a click.
resource "aws_sns_topic_subscription" "alerts_email" {
  count     = local.has_alert_email ? 1 : 0
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = local.alert_email
}

resource "aws_sns_topic_subscription" "alerts_us_east_1_email" {
  count     = local.has_alert_email ? 1 : 0
  provider  = aws.us_east_1
  topic_arn = aws_sns_topic.alerts_us_east_1.arn
  protocol  = "email"
  endpoint  = local.alert_email
}

# ---------- Cost alert ----------
# Real usage, before credits and refunds: credits hide what the setup costs.

resource "aws_budgets_budget" "monthly" {
  name         = "${var.project}-${var.environment}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_types {
    include_credit = false
    include_refund = false
  }

  dynamic "notification" {
    for_each = [
      { type = "ACTUAL", percent = 50 },
      { type = "ACTUAL", percent = 80 },
      { type = "ACTUAL", percent = 100 },
      { type = "FORECASTED", percent = 100 },
    ]
    content {
      comparison_operator       = "GREATER_THAN"
      threshold                 = notification.value.percent
      threshold_type            = "PERCENTAGE"
      notification_type         = notification.value.type
      subscriber_sns_topic_arns = [aws_sns_topic.alerts.arn]
    }
  }

  depends_on = [aws_sns_topic_policy.alerts]
}

# ---------- Log groups ----------
# Created here (not by the agent) so they outlive servers and platform
# teardowns, and so their retention is set: 14 days, then deleted.

resource "aws_cloudwatch_log_group" "api" {
  name              = "/${var.project}/${var.environment}/api"
  retention_in_days = var.log_retention_days
}

resource "aws_cloudwatch_log_group" "system" {
  name              = "/${var.project}/${var.environment}/system"
  retention_in_days = var.log_retention_days
}

# Counts the API's error lines ({"level":"error",...}); the platform stack
# alarms on it.
resource "aws_cloudwatch_log_metric_filter" "api_errors" {
  name           = "api-errors"
  log_group_name = aws_cloudwatch_log_group.api.name
  pattern        = "{ $.level = \"error\" }"

  metric_transformation {
    name          = "ErrorCount"
    namespace     = "Streamly/App"
    value         = "1"
    default_value = "0"
    unit          = "Count"
  }
}
