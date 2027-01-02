# ALARMS for the database and the auto-stop function. They email through the
# foundation stack's alert topic. While the database is stopped there is no
# data, which counts as "OK" (treat_missing_data = notBreaching).

locals {
  alerts = [local.foundation.alerts_topic_arn]
  db_id  = module.database.instance_id
}

resource "aws_cloudwatch_metric_alarm" "db_cpu" {
  alarm_name          = "${local.db_id}-cpu-high"
  alarm_description   = "Database CPU above 80% for 15 minutes: slow queries or too much load for db.t4g.micro."
  namespace           = "AWS/RDS"
  metric_name         = "CPUUtilization"
  dimensions          = { DBInstanceIdentifier = local.db_id }
  statistic           = "Average"
  period              = 300
  evaluation_periods  = 3
  threshold           = 80
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alerts
  ok_actions          = local.alerts
}

resource "aws_cloudwatch_metric_alarm" "db_storage" {
  alarm_name          = "${local.db_id}-storage-low"
  alarm_description   = "Less than 2 GiB free disk on the database (storage autoscaling is off on purpose)."
  namespace           = "AWS/RDS"
  metric_name         = "FreeStorageSpace"
  dimensions          = { DBInstanceIdentifier = local.db_id }
  statistic           = "Minimum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 2 * 1024 * 1024 * 1024
  comparison_operator = "LessThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alerts
  ok_actions          = local.alerts
}

# db.t4g.micro allows roughly 80 connections. Each API server opens a small
# pool, so a high count means a leak or far more servers than planned.
resource "aws_cloudwatch_metric_alarm" "db_connections" {
  alarm_name          = "${local.db_id}-connections-high"
  alarm_description   = "More than 60 database connections for 10 minutes (the limit is about 80)."
  namespace           = "AWS/RDS"
  metric_name         = "DatabaseConnections"
  dimensions          = { DBInstanceIdentifier = local.db_id }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 2
  threshold           = 60
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alerts
  ok_actions          = local.alerts
}

resource "aws_cloudwatch_metric_alarm" "auto_stop_errors" {
  alarm_name          = "${local.auto_stop_name}-errors"
  alarm_description   = "The DB auto-stop function failed: the database may keep running (and billing) after AWS's 7-day restart."
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = aws_lambda_function.auto_stop.function_name }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alerts
}
