# Application Load Balancer for the API.
#
# Only CloudFront may talk to it, enforced twice:
#   1. Network: the security group allows only AWS's CloudFront origin-facing
#      IP ranges (an AWS-managed prefix list).
#   2. Application: CloudFront adds a secret header to every request; requests
#      without it get 403 from the listener's default action.
# (1) alone isn't enough: anyone's CloudFront distribution comes from those IPs.

terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "alb" {
  name        = "${var.name}-alb"
  description = "ALB: HTTPS from CloudFront only"
  vpc_id      = var.vpc_id

  tags = { Name = "${var.name}-alb" }
}

resource "aws_vpc_security_group_ingress_rule" "from_cloudfront" {
  security_group_id = aws_security_group.alb.id
  description       = "HTTPS from CloudFront edge locations only"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
}

# Egress to the app servers is added by the compute module (it knows their SG).

resource "aws_lb" "this" {
  name               = "${var.name}-alb"
  load_balancer_type = "application"
  internal           = false
  subnets            = var.public_subnet_ids
  security_groups    = [aws_security_group.alb.id]

  drop_invalid_header_fields = true # reject requests with malformed headers (request smuggling)
  idle_timeout               = 60
  enable_deletion_protection = false # dev: must be destroyable by the pipeline

  # Access logs cost money (S3 + requests); enable in production.
}

resource "aws_lb_target_group" "api" {
  name        = "${var.name}-api"
  port        = var.app_port
  protocol    = "HTTP"
  vpc_id      = var.vpc_id
  target_type = "instance"

  # How long the ALB keeps sending in-flight requests to an instance that is
  # being removed. The API shuts down gracefully within this window.
  deregistration_delay = 30

  health_check {
    path    = "/api/health" # 200 only if the instance can query PostgreSQL
    matcher = "200"
    # A dead server is taken out after 3 failed checks 5 s apart (~15 s). It was
    # 3 x 15 s; the fire drill measured ~40 s of 502s after a crash at that
    # setting. The timeout must be shorter than the interval; the health route
    # answers in milliseconds (its database check gives up after 2 s).
    interval            = 5
    timeout             = 4
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}

# HTTPS only; there is no port-80 listener at all. (The CloudFront prefix list
# counts as ~55 security group rules, so opening a second port for it would
# also exceed the default 60-rule limit.)
resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.this.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06" # TLS 1.2 + 1.3 only
  certificate_arn   = var.certificate_arn

  # Anything that did NOT come through our CloudFront distribution.
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      message_body = "Forbidden"
      status_code  = "403"
    }
  }
}

resource "aws_lb_listener_rule" "from_cloudfront" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 1

  condition {
    http_header {
      http_header_name = var.origin_verify_header_name
      values           = [var.origin_verify_header_value]
    }
  }

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
}
