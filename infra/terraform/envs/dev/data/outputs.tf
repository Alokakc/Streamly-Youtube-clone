output "db_instance_id" {
  value = module.database.instance_id
}

output "db_address" {
  value = module.database.address
}

output "db_port" {
  value = module.database.port
}

output "db_name" {
  value = module.database.db_name
}

output "db_master_secret_arn" {
  description = "Read by the API servers at boot (never copied into SSM or state as plain text)."
  value       = module.database.master_secret_arn
}

output "db_client_security_group_id" {
  value = module.database.client_security_group_id
}
