# API servers: a launch template + Auto Scaling group in the private subnets.
#
# Image: the launch template doesn't contain an AMI id. It points at an SSM
# parameter ("resolve:ssm:..."), which the backend pipeline updates after each
# Packer build. New instances (scale-out or instance refresh) always start from
# the current golden image, and a deploy never needs a Terraform change.

terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

data "aws_region" "current" {}
data "aws_caller_identity" "current" {}

locals {
  region     = data.aws_region.current.region
  account_id = data.aws_caller_identity.current.account_id
}

# ---------- Security group ----------

resource "aws_security_group" "app" {
  name        = "${var.name}-app"
  description = "API instances: traffic only from the ALB"
  vpc_id      = var.vpc_id

  tags = { Name = "${var.name}-app" }
}

resource "aws_vpc_security_group_ingress_rule" "from_alb" {
  security_group_id            = aws_security_group.app.id
  description                  = "API port from the load balancer only"
  ip_protocol                  = "tcp"
  from_port                    = var.app_port
  to_port                      = var.app_port
  referenced_security_group_id = var.alb_security_group_id
}

resource "aws_vpc_security_group_egress_rule" "alb_to_app" {
  security_group_id            = var.alb_security_group_id
  description                  = "ALB to API instances"
  ip_protocol                  = "tcp"
  from_port                    = var.app_port
  to_port                      = var.app_port
  referenced_security_group_id = aws_security_group.app.id
}

# Outbound through the NAT Gateway: HTTPS (AWS APIs, S3, SSM, Secrets Manager,
# Google certs) and HTTP for Ubuntu security updates. The database (port 5432)
# is allowed by the data stack's db-clients group. Nothing else.
resource "aws_vpc_security_group_egress_rule" "https" {
  security_group_id = aws_security_group.app.id
  description       = "HTTPS: AWS APIs, SSM, Google token certs"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  cidr_ipv4         = "0.0.0.0/0"
}

resource "aws_vpc_security_group_egress_rule" "http_updates" {
  security_group_id = aws_security_group.app.id
  description       = "HTTP: Ubuntu security updates"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
  cidr_ipv4         = "0.0.0.0/0"
}

# ---------- IAM role: exactly what the API needs, nothing more ----------

data "aws_iam_policy_document" "assume_ec2" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "app" {
  name               = "${var.name}-app"
  assume_role_policy = data.aws_iam_policy_document.assume_ec2.json
}

# Session Manager: shell access without SSH keys or open port 22.
resource "aws_iam_role_policy_attachment" "ssm_core" {
  role       = aws_iam_role.app.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

data "aws_iam_policy_document" "app" {
  statement {
    sid       = "MediaObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${var.media_bucket_arn}/*"]
  }

  statement {
    sid     = "ReadAppConfig"
    actions = ["ssm:GetParametersByPath", "ssm:GetParameters", "ssm:GetParameter"]
    resources = [
      "arn:aws:ssm:${local.region}:${local.account_id}:parameter${var.config_ssm_path}",
      "arn:aws:ssm:${local.region}:${local.account_id}:parameter${var.config_ssm_path}/*",
    ]
  }

  # CloudWatch agent: write to our log groups (streams are named after the
  # instance), and publish memory/disk metrics in its own namespace only.
  statement {
    sid       = "ShipLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams"]
    resources = flatten([for arn in var.log_group_arns : [arn, "${arn}:log-stream:*"]])
  }

  statement {
    sid       = "AgentMetrics"
    actions   = ["cloudwatch:PutMetricData"]
    resources = ["*"] # PutMetricData has no resource ARNs; limited by namespace below
    condition {
      test     = "StringEquals"
      variable = "cloudwatch:namespace"
      values   = [var.agent_metrics_namespace]
    }
  }

  # The agent reads the instance's tags to add the AutoScalingGroupName dimension.
  statement {
    sid       = "AgentTags"
    actions   = ["ec2:DescribeTags"]
    resources = ["*"] # Describe* calls don't support resource-level permissions
  }

  # SecureString parameters use the AWS-managed key; decrypt only via SSM.
  statement {
    sid       = "DecryptConfigViaSsm"
    actions   = ["kms:Decrypt"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["ssm.${local.region}.amazonaws.com"]
    }
  }
}

# Secrets Manager secrets the app may read (e.g. the RDS-managed database
# credentials). Separate statement so it is absent when there are none.
data "aws_iam_policy_document" "secrets" {
  count = length(var.readable_secret_arns) > 0 ? 1 : 0

  source_policy_documents = [data.aws_iam_policy_document.app.json]

  statement {
    sid       = "ReadAppSecrets"
    actions   = ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"]
    resources = var.readable_secret_arns
  }
}

resource "aws_iam_role_policy" "app" {
  name   = "app"
  role   = aws_iam_role.app.id
  policy = length(var.readable_secret_arns) > 0 ? data.aws_iam_policy_document.secrets[0].json : data.aws_iam_policy_document.app.json
}

resource "aws_iam_instance_profile" "app" {
  name = "${var.name}-app"
  role = aws_iam_role.app.name
}

# ---------- Launch template ----------

resource "aws_launch_template" "app" {
  name                   = "${var.name}-app"
  image_id               = "resolve:ssm:${var.ami_ssm_parameter}"
  instance_type          = var.instance_type
  update_default_version = true

  iam_instance_profile {
    arn = aws_iam_instance_profile.app.arn
  }

  network_interfaces {
    associate_public_ip_address = false # private subnets only, outbound via NAT
    security_groups             = concat([aws_security_group.app.id], var.extra_security_group_ids)
    delete_on_termination       = true
  }

  # IMDSv2 only: blocks the classic SSRF trick of stealing the role's
  # credentials through http://169.254.169.254 from a vulnerable app.
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  # "standard" throttles a busy t3 to its baseline (10% on t3.micro) instead of
  # billing for extra CPU; "unlimited" bills surplus usage but never throttles.
  credit_specification {
    cpu_credits = var.cpu_credits
  }

  # Detailed monitoring = 1-minute EC2 metrics, so scaling reacts in minutes
  # instead of ~15 (basic monitoring publishes every 5 minutes).
  monitoring {
    enabled = var.detailed_monitoring
  }

  block_device_mappings {
    device_name = "/dev/sda1" # Ubuntu root volume
    ebs {
      volume_size           = 8
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  # The image contains the app but no configuration. This tells the instance
  # where its configuration lives, then starts the service (see Ansible role "app").
  user_data = base64encode(<<-EOT
    #!/bin/bash
    set -euo pipefail
    install -d -m 0755 /etc/streamly
    cat > /etc/streamly/bootstrap.env <<EOF
    AWS_REGION=${local.region}
    SSM_CONFIG_PATH=${var.config_ssm_path}
    EOF
    systemctl enable --now streamly-api.service
  EOT
  )

  tag_specifications {
    resource_type = "instance"
    tags          = merge(var.tags, { Name = "${var.name}-api" })
  }

  tag_specifications {
    resource_type = "volume"
    tags          = merge(var.tags, { Name = "${var.name}-api" })
  }
}

# ---------- Auto Scaling group ----------

resource "aws_autoscaling_group" "app" {
  name                = "${var.name}-api"
  vpc_zone_identifier = var.private_subnet_ids
  target_group_arns   = [var.target_group_arn]

  min_size         = var.min_size
  max_size         = var.max_size
  desired_capacity = var.desired_capacity

  # Replace instances the ALB considers unhealthy, not only dead ones.
  health_check_type         = "ELB"
  health_check_grace_period = 180

  # When there are more servers than wanted (after a scale-out, or a cancelled
  # instance refresh), remove the NEWEST first: they are the unproven ones. With
  # the default policy, cancelling a refresh of a broken image removed the two
  # healthy old servers and kept the broken new ones (INC-020).
  termination_policies = ["NewestInstance"]

  launch_template {
    id      = aws_launch_template.app.id
    version = aws_launch_template.app.latest_version
  }

  # Changes to the launch template (instance type, user data, ...) roll out
  # one instance at a time: a new one must be healthy before an old one goes.
  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 100
      max_healthy_percentage = 200
      instance_warmup        = 120
    }
  }

  wait_for_capacity_timeout = "15m"
  # ...and until that many pass the load balancer's health check. An apply that
  # creates servers which never become healthy fails, instead of "succeeding"
  # with a broken site (it doubles as a smoke test).
  wait_for_elb_capacity = var.min_size

  dynamic "tag" {
    for_each = merge(var.tags, { Name = "${var.name}-api" })
    content {
      key                 = tag.key
      value               = tag.value
      propagate_at_launch = true
    }
  }

  lifecycle {
    # The scaling policy changes desired capacity at runtime; Terraform
    # shouldn't reset it on every apply.
    ignore_changes = [desired_capacity]
  }
}

# Keep average CPU around the target by adding/removing instances (1..3).
resource "aws_autoscaling_policy" "cpu" {
  name                   = "${var.name}-cpu-target"
  autoscaling_group_name = aws_autoscaling_group.app.name
  policy_type            = "TargetTrackingScaling"

  target_tracking_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ASGAverageCPUUtilization"
    }
    target_value = var.cpu_target_percent
  }
}
