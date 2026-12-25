# CloudFront: one HTTPS entry point (https://dxxxx.cloudfront.net) for the
# React app (S3) and the API (ALB). Cache rules, per path:
#
#   /api/*     -> ALB   never cached; cookies, query strings, all methods passed on
#   /assets/*  -> S3    cached 1 year (Vite puts a content hash in every file name)
#   default    -> S3    index.html & page URLs: revalidated on every request
#                       (objects are uploaded with Cache-Control: no-cache)

terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

# AWS-managed policies (looked up by name, so no magic ids in the code).
data "aws_cloudfront_cache_policy" "disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

# Everything the browser sent (cookies, query strings, headers) except Host,
# which must be the ALB's own name for the ALB to route the request.
data "aws_cloudfront_origin_request_policy" "all_viewer_except_host" {
  name = "Managed-AllViewerExceptHostHeader"
}

data "aws_cloudfront_response_headers_policy" "security_headers" {
  name = "Managed-SecurityHeadersPolicy" # HSTS, nosniff, frame-options, referrer-policy, XSS
}

locals {
  s3_origin_id  = "web-s3"
  alb_origin_id = "api-alb"
}

# HTML and other non-hashed files: honour the Cache-Control the pipeline sets on
# each object (index.html: no-cache -> revalidate every time, small files: 5 min).
# Nothing in the cache key besides the path: cookies or query strings would only
# split the cache, these files are identical for every user.
resource "aws_cloudfront_cache_policy" "html" {
  name        = "${var.name}-html"
  comment     = "index.html and page URLs: honour origin Cache-Control (no-cache)"
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 3600

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true

    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
  }
}

# Single-page app routing: /video/123, /search?q=x ... don't exist as files in
# S3, so rewrite every path without a file extension to /index.html.
# Deliberately NOT done with a "404 -> index.html" custom error response: that
# would apply to the whole distribution and turn real API 404s into HTML.
resource "aws_cloudfront_function" "spa_rewrite" {
  name    = "${var.name}-spa-rewrite"
  runtime = "cloudfront-js-2.0"
  comment = "Rewrite page URLs (no file extension) to /index.html"
  publish = true
  code    = <<-EOT
    function handler(event) {
      var request = event.request;
      var uri = request.uri;
      var lastSegment = uri.substring(uri.lastIndexOf('/') + 1);
      if (lastSegment.indexOf('.') === -1) {
        request.uri = '/index.html';
      }
      return request;
    }
  EOT
}

resource "aws_cloudfront_origin_access_control" "web" {
  name                              = "${var.name}-web"
  description                       = "CloudFront -> private web bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "this" {
  enabled             = true
  is_ipv6_enabled     = true
  comment             = "${var.name}: React app + API"
  default_root_object = "index.html"
  price_class         = var.price_class
  aliases             = var.aliases
  http_version        = "http2and3"

  origin {
    origin_id                = local.s3_origin_id
    domain_name              = var.web_bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.web.id
  }

  origin {
    origin_id   = local.alb_origin_id
    domain_name = var.origin_domain_name # origin.<domain>, matches the ALB's certificate

    # The ALB only answers requests carrying this header (see modules/alb).
    custom_header {
      name  = var.origin_verify_header_name
      value = var.origin_verify_header_value
    }

    custom_origin_config {
      http_port  = 80
      https_port = 443
      # Encrypted all the way: CloudFront -> ALB is HTTPS too, verified
      # against the ALB's certificate for origin.<domain>.
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
      origin_read_timeout    = 30
    }
  }

  # ---- /api/*: dynamic, per-user, contains expiring pre-signed URLs: NEVER cache
  ordered_cache_behavior {
    path_pattern     = "/api/*"
    target_origin_id = local.alb_origin_id

    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods         = ["GET", "HEAD"]

    cache_policy_id            = data.aws_cloudfront_cache_policy.disabled.id
    origin_request_policy_id   = data.aws_cloudfront_origin_request_policy.all_viewer_except_host.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security_headers.id
    compress                   = false
  }

  # ---- /assets/*: content-hashed file names, safe to cache for a year
  ordered_cache_behavior {
    path_pattern     = "/assets/*"
    target_origin_id = local.s3_origin_id

    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]

    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security_headers.id
    compress                   = true
  }

  # ---- default: index.html, page URLs, favicon
  default_cache_behavior {
    target_origin_id = local.s3_origin_id

    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]

    cache_policy_id            = aws_cloudfront_cache_policy.html.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security_headers.id
    compress                   = true

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.spa_rewrite.arn
    }
  }

  # Don't keep serving a cached error after the origin recovers
  # (CloudFront's default is 10 seconds).
  dynamic "custom_error_response" {
    for_each = [500, 502, 503, 504]
    content {
      error_code            = custom_error_response.value
      error_caching_min_ttl = 0
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  # Our own ACM certificate (us-east-1) for the domain. SNI only (a dedicated-IP
  # certificate costs $600/month); TLS 1.2+ for browsers.
  viewer_certificate {
    acm_certificate_arn      = var.acm_certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

# The web bucket stays private; only THIS distribution may read it.
data "aws_iam_policy_document" "web_bucket" {
  statement {
    sid       = "CloudFrontReadOnly"
    actions   = ["s3:GetObject"]
    resources = ["${var.web_bucket_arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.this.arn]
    }
  }

  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]
    resources = [
      var.web_bucket_arn,
      "${var.web_bucket_arn}/*",
    ]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "web" {
  bucket = var.web_bucket_name
  policy = data.aws_iam_policy_document.web_bucket.json
}
