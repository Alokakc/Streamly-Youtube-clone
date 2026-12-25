# Domain and TLS certificates. Long-lived, so they live here, not in platform:
# the URL (https://streamlyhub.click) never changes when the platform is rebuilt.
#
# The hosted zone was created by Route 53 when the domain was registered, and
# the registrar's nameservers point at it. Terraform only LOOKS IT UP and adds
# records; it never creates or deletes the zone. A recreated zone would get new
# nameservers and silently break the domain until the registrar was updated.

data "aws_route53_zone" "main" {
  name         = var.domain_name
  private_zone = false
}

# ---- CloudFront certificate (must be in us-east-1) ---------------------------

resource "aws_acm_certificate" "cdn" {
  provider = aws.us_east_1

  domain_name               = var.domain_name
  subject_alternative_names = ["*.${var.domain_name}"]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

# ---- ALB certificate (same region as the ALB) --------------------------------
# For origin.<domain>: CloudFront connects to the ALB over HTTPS with this name.
# A separate name from the CloudFront certificate, so their validation records
# never collide.

resource "aws_acm_certificate" "origin" {
  domain_name       = "origin.${var.domain_name}"
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

# ---- DNS validation (ACM checks a CNAME it gave us, renews automatically) ----

locals {
  # for_each keys must be known at plan time, but a new certificate's validation
  # details aren't. So the keys are the fixed names and only the record values
  # are looked up. "*.domain" has no entry: ACM gives it the SAME validation
  # record as the apex.
  validation_options = concat(
    tolist(aws_acm_certificate.cdn.domain_validation_options),
    tolist(aws_acm_certificate.origin.domain_validation_options),
  )
  validated_names = toset([var.domain_name, "origin.${var.domain_name}"])
}

resource "aws_route53_record" "cert_validation" {
  for_each = local.validated_names

  zone_id         = data.aws_route53_zone.main.zone_id
  name            = one([for o in local.validation_options : o.resource_record_name if o.domain_name == each.key])
  type            = one([for o in local.validation_options : o.resource_record_type if o.domain_name == each.key])
  records         = [one([for o in local.validation_options : o.resource_record_value if o.domain_name == each.key])]
  ttl             = 300
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "cdn" {
  provider = aws.us_east_1

  certificate_arn = aws_acm_certificate.cdn.arn
  validation_record_fqdns = [
    for dvo in aws_acm_certificate.cdn.domain_validation_options : dvo.resource_record_name
  ]
  depends_on = [aws_route53_record.cert_validation]
}

resource "aws_acm_certificate_validation" "origin" {
  certificate_arn = aws_acm_certificate.origin.arn
  validation_record_fqdns = [
    for dvo in aws_acm_certificate.origin.domain_validation_options : dvo.resource_record_name
  ]
  depends_on = [aws_route53_record.cert_validation]
}
