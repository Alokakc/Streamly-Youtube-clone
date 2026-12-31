output "vpc_id" {
  value = aws_vpc.this.id
}

output "vpc_cidr" {
  value = aws_vpc.this.cidr_block
}

output "azs" {
  value = local.azs
}

output "public_subnet_ids" {
  description = "For the load balancer and the NAT Gateway."
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "For the Auto Scaling group."
  value       = aws_subnet.private[*].id
}

output "private_route_table_ids" {
  description = "One per private subnet; modules/nat adds their default route."
  value       = aws_route_table.private[*].id
}

output "database_subnet_ids" {
  description = "For the RDS subnet group (no internet route)."
  value       = aws_subnet.database[*].id
}
