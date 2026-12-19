module "storage" {
  source = "../../modules/storage"

  name_prefix          = var.project
  cors_allowed_origins = var.cors_allowed_origins
}
