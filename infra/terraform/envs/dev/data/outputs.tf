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

output "cognito_user_pool_id" {
  value = aws_cognito_user_pool.this.id
}

output "cognito_login_domain" {
  description = "Google's OAuth client must allow <this>/oauth2/idpresponse as a redirect URI."
  value       = local.cognito_domain
}
