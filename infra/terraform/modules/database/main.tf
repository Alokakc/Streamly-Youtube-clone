# PostgreSQL on RDS, in the database subnets (no internet route).
#
# Access is by security group membership, not by IP: the database admits port
# 5432 only from the "db-clients" group, which the platform stack attaches to the
# API servers. Nothing else in the VPC, or outside it, can open a connection.
#
# The master password is generated and stored by RDS in Secrets Manager
# (manage_master_user_password): it is never in Terraform code, state or logs.

# ---------- Security groups ----------

resource "aws_security_group" "db" {
  name        = "${var.name}-db"
  description = "PostgreSQL: only from members of ${var.name}-db-clients"
  vpc_id      = var.vpc_id
  tags        = { Name = "${var.name}-db" }
}

# Attach this group to anything that may talk to the database.
resource "aws_security_group" "clients" {
  name        = "${var.name}-db-clients"
  description = "Membership grants access to the PostgreSQL database"
  vpc_id      = var.vpc_id
  tags        = { Name = "${var.name}-db-clients" }
}

resource "aws_vpc_security_group_ingress_rule" "db_from_clients" {
  security_group_id            = aws_security_group.db.id
  description                  = "PostgreSQL from db-clients"
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
  referenced_security_group_id = aws_security_group.clients.id
}

resource "aws_vpc_security_group_egress_rule" "clients_to_db" {
  security_group_id            = aws_security_group.clients.id
  description                  = "PostgreSQL to the database"
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
  referenced_security_group_id = aws_security_group.db.id
}

# ---------- Placement and settings ----------

resource "aws_db_subnet_group" "this" {
  name        = var.name
  description = "Database subnets (no internet route)"
  subnet_ids  = var.subnet_ids
}

resource "aws_db_parameter_group" "this" {
  # name_prefix, not name: create_before_destroy needs the replacement to have
  # a different name while the old group still exists.
  name_prefix = "${var.name}-${replace(var.parameter_group_family, ".", "-")}-"
  family      = var.parameter_group_family
  description = "${var.name}: TLS required, slow-query and connection logging"

  parameter {
    name  = "rds.force_ssl" # reject unencrypted connections
    value = "1"
    # RDS records this one as pending-reboot (it is in effect from the first
    # boot); matching it avoids a permanent diff in every plan.
    apply_method = "pending-reboot"
  }
  parameter {
    name  = "log_min_duration_statement" # log queries slower than 500 ms
    value = "500"
  }
  parameter {
    # PostgreSQL 18 made this a list (receipt, authentication, authorization,
    # setup_durations); before 18 it was on/off.
    name  = "log_connections"
    value = "all"
  }
  parameter {
    name  = "log_disconnections"
    value = "1"
  }

  lifecycle {
    create_before_destroy = true # a major upgrade needs a new group before the old one goes
  }
}

# RDS creates this log group on first write with "never expire"; creating it
# first sets a retention.
resource "aws_cloudwatch_log_group" "postgresql" {
  name              = "/aws/rds/instance/${var.name}/postgresql"
  retention_in_days = var.log_retention_days
}

# ---------- The database ----------

resource "aws_db_instance" "this" {
  identifier     = var.name
  engine         = "postgres"
  engine_version = var.engine_version # major only: minor versions are applied by AWS
  instance_class = var.instance_class

  db_name                     = var.db_name
  username                    = var.master_username
  manage_master_user_password = true # RDS generates it into Secrets Manager

  allocated_storage     = var.allocated_storage_gb
  max_allocated_storage = 0 # no storage autoscaling: cost stays predictable
  storage_type          = "gp3"
  storage_encrypted     = true # AWS-managed KMS key

  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [aws_security_group.db.id]
  parameter_group_name   = aws_db_parameter_group.this.name
  publicly_accessible    = false
  multi_az               = var.multi_az
  port                   = 5432

  backup_retention_period  = var.backup_retention_days
  backup_window            = "20:30-21:00" # 02:00-02:30 IST
  maintenance_window       = "sun:21:30-sun:22:30"
  copy_tags_to_snapshot    = true
  delete_automated_backups = false # keep point-in-time backups even if the instance is deleted

  auto_minor_version_upgrade  = true
  allow_major_version_upgrade = false
  apply_immediately           = var.apply_immediately

  enabled_cloudwatch_logs_exports = ["postgresql"]

  deletion_protection       = var.deletion_protection
  skip_final_snapshot       = false
  final_snapshot_identifier = "${var.name}-final"

  depends_on = [aws_cloudwatch_log_group.postgresql]
}
