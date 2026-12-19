output "asg_name" {
  description = "Used by the backend pipeline to start instance refreshes."
  value       = aws_autoscaling_group.app.name
}

output "app_security_group_id" {
  value = aws_security_group.app.id
}

output "instance_role_name" {
  value = aws_iam_role.app.name
}
