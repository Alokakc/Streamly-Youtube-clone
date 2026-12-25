# DNS records for this platform build. The hosted zone and certificates are in
# the foundation stack; these records come and go with the platform, so the same
# URL always points at the current CloudFront distribution and ALB.

# https://streamlyhub.click -> CloudFront (IPv4 + IPv6)
resource "aws_route53_record" "app" {
  for_each = toset(["A", "AAAA"])

  zone_id = local.foundation.route53_zone_id
  name    = local.app_domain
  type    = each.value

  alias {
    name                   = module.cdn.domain_name
    zone_id                = module.cdn.hosted_zone_id
    evaluate_target_health = false
  }
}

# origin.streamlyhub.click -> ALB. Only CloudFront uses this name (the ALB
# rejects requests without CloudFront's secret header and its security group
# admits only CloudFront's IP ranges), but it must resolve publicly so that
# CloudFront can connect over HTTPS and verify the ALB certificate.
resource "aws_route53_record" "origin" {
  zone_id = local.foundation.route53_zone_id
  name    = local.origin_domain
  type    = "A"

  alias {
    name                   = module.alb.alb_dns_name
    zone_id                = module.alb.alb_zone_id
    evaluate_target_health = false
  }
}
