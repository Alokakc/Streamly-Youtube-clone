# NAT Gateway(s) for an existing VPC (modules/network): the one network piece
# billed by the hour (~$1.35/day), so it lives in the platform stack and is
# destroyed with it. Adds the private subnets' default route.

locals {
  nat_count = var.single_nat_gateway ? 1 : length(var.public_subnet_ids)
}

resource "aws_nat_gateway" "this" {
  count = local.nat_count

  allocation_id = var.eip_allocation_ids[count.index]
  subnet_id     = var.public_subnet_ids[count.index]
  tags          = { Name = "${var.name}-nat-${count.index}" }
}

resource "aws_route" "private_default" {
  count = length(var.private_route_table_ids)

  route_table_id         = var.private_route_table_ids[count.index]
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.this[var.single_nat_gateway ? 0 : count.index].id
}
