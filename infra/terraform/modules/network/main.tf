# VPC with three subnet tiers across AZs. Everything here is free, so it lives
# in the long-lived foundation stack. The NAT Gateway (billed per hour) and the
# private subnets' default route are added by modules/nat in the platform stack.
#
#   Internet ⇄ Internet Gateway ⇄ public subnets    (ALB, NAT Gateway)
#                                      ⇣ NAT (platform stack)
#                                 private subnets   (app servers, no public IPs)
#                                      ⇣ port 5432 only
#                                 database subnets  (RDS; NO route to the internet at all)
#
# Subnet plan for 10.20.0.0/16:  public   10.20.0.0/24,  10.20.1.0/24, ...
#                                private  10.20.10.0/24, 10.20.11.0/24, ...
#                                database 10.20.20.0/24, 10.20.21.0/24, ...

data "aws_availability_zones" "available" {
  state = "available"
}

locals {
  azs = slice(data.aws_availability_zones.available.names, 0, var.az_count)

  public_cidrs   = [for i in range(var.az_count) : cidrsubnet(var.vpc_cidr, 8, i)]
  private_cidrs  = [for i in range(var.az_count) : cidrsubnet(var.vpc_cidr, 8, i + 10)]
  database_cidrs = [for i in range(var.az_count) : cidrsubnet(var.vpc_cidr, 8, i + 20)]
}

resource "aws_vpc" "this" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true # needed for SSM Session Manager and VPC endpoints

  tags = { Name = var.name }
}

# AWS creates a "default" security group in every VPC that allows all traffic
# between its members. Taking it over with no rules makes it deny everything,
# so nothing can end up in it by accident.
resource "aws_default_security_group" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-default-deny-all" }
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = var.name }
}

# ---------- Public subnets: only the load balancer and the NAT Gateway ----------

resource "aws_subnet" "public" {
  count = var.az_count

  vpc_id            = aws_vpc.this.id
  cidr_block        = local.public_cidrs[count.index]
  availability_zone = local.azs[count.index]

  # Nothing launched here gets a public IP automatically; the ALB and NAT get theirs explicitly.
  map_public_ip_on_launch = false

  tags = { Name = "${var.name}-public-${local.azs[count.index]}", Tier = "public" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-public" }
}

resource "aws_route" "public_internet" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.this.id
}

resource "aws_route_table_association" "public" {
  count = var.az_count

  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# ---------- Private subnets: the app servers ----------

resource "aws_subnet" "private" {
  count = var.az_count

  vpc_id                  = aws_vpc.this.id
  cidr_block              = local.private_cidrs[count.index]
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = false

  tags = { Name = "${var.name}-private-${local.azs[count.index]}", Tier = "private" }
}

# One route table per private subnet, so per-AZ NAT works by just flipping
# single_nat_gateway. Their 0.0.0.0/0 route to the NAT is added by modules/nat.
resource "aws_route_table" "private" {
  count = var.az_count

  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-private-${local.azs[count.index]}" }
}

resource "aws_route_table_association" "private" {
  count = var.az_count

  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

# ---------- Database subnets: RDS only ----------
# Their route table has only the implicit "local" route: nothing in here can
# reach the internet or be reached from it, whatever its security group says.

resource "aws_subnet" "database" {
  count = var.az_count

  vpc_id                  = aws_vpc.this.id
  cidr_block              = local.database_cidrs[count.index]
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = false

  tags = { Name = "${var.name}-database-${local.azs[count.index]}", Tier = "database" }
}

resource "aws_route_table" "database" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name}-database" }
}

resource "aws_route_table_association" "database" {
  count = var.az_count

  subnet_id      = aws_subnet.database[count.index].id
  route_table_id = aws_route_table.database.id
}

# ---------- S3 Gateway endpoint (free) ----------
# Traffic from the servers to S3 (videos, the app artifact) stays inside AWS
# instead of going through the NAT Gateway, which charges per GB.
data "aws_region" "current" {}

resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.this.id
  service_name      = "com.amazonaws.${data.aws_region.current.region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = aws_route_table.private[*].id

  tags = { Name = "${var.name}-s3" }
}
