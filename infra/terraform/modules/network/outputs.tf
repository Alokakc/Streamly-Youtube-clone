output "vpc_id" {
  value = aws_vpc.this.id
}

output "vpc_cidr" {
  value = aws_vpc.this.cidr_block
}

output "public_subnet_ids" {
  description = "For the load balancer."
  value       = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  description = "For the Auto Scaling group."
  value       = aws_subnet.private[*].id
}

output "nat_public_ips" {
  description = "Outbound IPs of the private servers. Allow these (and only these) in MongoDB Atlas Network Access."
  value       = aws_eip.nat[*].public_ip
}

output "azs" {
  value = local.azs
}
