# Amazon Cognito: who the users are and how they sign in (email + password,
# or Google). Lives in the data stack because users are data: the pool must
# survive platform rebuilds, like the database.
#
#   browser ─▶ /api/auth/login ─▶ Cognito managed login page ─▶ (Google)
#           ◀─ /api/auth/callback?code=… ◀───────────────────────┘
#   The API swaps the code for tokens with the app client's secret and gives
#   the browser only a session cookie (server/auth/cognito.js).
#
# Secrets: the Google client id/secret are put in SSM by scripts/put-google-oauth.sh
# (never in git). Terraform reads them and Cognito generates the app client
# secret, so both end up in this stack's state: encrypted, private S3 bucket.
# That is the accepted trade-off for an identity provider managed as code.

locals {
  app_url          = "https://${local.foundation.domain_name}"
  local_dev_url    = "http://localhost:5173" # Vite dev server on the laptop
  cognito_domain   = "https://${aws_cognito_user_pool_domain.this.domain}.auth.${var.aws_region}.amazoncognito.com"
  google_ssm       = "/${var.project}/${var.environment}/auth"
  identity_sources = concat(["COGNITO"], var.enable_google_sign_in ? [aws_cognito_identity_provider.google[0].provider_name] : [])
}

resource "aws_cognito_user_pool" "this" {
  name                = local.name
  user_pool_tier      = "ESSENTIALS" # managed login; free up to 10,000 monthly active users
  deletion_protection = var.deletion_protection ? "ACTIVE" : "INACTIVE"

  # Users sign in with their email address; Cognito verifies it with a code.
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
  username_configuration {
    case_sensitive = false
  }

  password_policy {
    minimum_length                   = 8
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = false
    temporary_password_validity_days = 7
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  # Cognito's own sender: 50 emails a day, fine for a demo (Amazon SES for real traffic).
  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }

  # Shown on the sign-up form; becomes the channel name (made unique by the API).
  schema {
    name                = "name"
    attribute_data_type = "String"
    required            = true
    mutable             = true
    string_attribute_constraints {
      min_length = 1
      max_length = 60
    }
  }
}

resource "aws_cognito_user_pool_domain" "this" {
  domain                = var.cognito_domain_prefix # <prefix>.auth.<region>.amazoncognito.com
  user_pool_id          = aws_cognito_user_pool.this.id
  managed_login_version = 2 # the current "managed login" pages (v1 is the classic hosted UI)
}

# ---- "Continue with Google" ---------------------------------------------------
data "aws_ssm_parameter" "google_client_id" {
  count = var.enable_google_sign_in ? 1 : 0
  name  = "${local.google_ssm}/GOOGLE_CLIENT_ID"
}

data "aws_ssm_parameter" "google_client_secret" {
  count = var.enable_google_sign_in ? 1 : 0
  name  = "${local.google_ssm}/GOOGLE_CLIENT_SECRET"
}

resource "aws_cognito_identity_provider" "google" {
  count         = var.enable_google_sign_in ? 1 : 0
  user_pool_id  = aws_cognito_user_pool.this.id
  provider_name = "Google"
  provider_type = "Google"

  provider_details = {
    client_id        = data.aws_ssm_parameter.google_client_id[0].value
    client_secret    = data.aws_ssm_parameter.google_client_secret[0].value
    authorize_scopes = "openid email profile"
  }

  # Google's claims -> Cognito user attributes (the API trusts email only if verified).
  attribute_mapping = {
    email          = "email"
    email_verified = "email_verified"
    name           = "name"
    picture        = "picture"
    username       = "sub"
  }
}

# ---- The app (our API) as an OAuth client -------------------------------------
resource "aws_cognito_user_pool_client" "app" {
  name         = "${local.name}-web"
  user_pool_id = aws_cognito_user_pool.this.id

  # Confidential client: the API proves itself with this secret at the token
  # endpoint, so a stolen code is useless without the server.
  generate_secret = true

  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"] # authorization code (+ PKCE, sent by the API)
  allowed_oauth_scopes                 = ["openid", "email", "profile"]
  supported_identity_providers         = local.identity_sources

  callback_urls = ["${local.app_url}/api/auth/callback", "${local.local_dev_url}/api/auth/callback"]
  logout_urls   = ["${local.app_url}/", "${local.local_dev_url}/"]

  # Only the managed login pages sign users in; no password API for scripts.
  explicit_auth_flows = ["ALLOW_REFRESH_TOKEN_AUTH"]

  prevent_user_existence_errors = "ENABLED" # "wrong email or password", never "no such user"
  enable_token_revocation       = true

  id_token_validity = 60 # minutes; only read once, at the callback
  token_validity_units {
    id_token = "minutes"
  }
}

# The look of the managed login pages (Cognito's default style). Without a
# style, managed login v2 has nothing to show.
resource "aws_cognito_managed_login_branding" "app" {
  user_pool_id                = aws_cognito_user_pool.this.id
  client_id                   = aws_cognito_user_pool_client.app.id
  use_cognito_provided_values = true
}

# ---- What the API needs at boot (streamly-fetch-config reads /app/*) -----------
resource "aws_ssm_parameter" "cognito" {
  for_each = {
    COGNITO_DOMAIN       = local.cognito_domain
    COGNITO_USER_POOL_ID = aws_cognito_user_pool.this.id
    COGNITO_CLIENT_ID    = aws_cognito_user_pool_client.app.id
  }

  name  = "/${var.project}/${var.environment}/app/${each.key}"
  type  = "String"
  value = each.value
}

resource "aws_ssm_parameter" "cognito_client_secret" {
  name  = "/${var.project}/${var.environment}/app/COGNITO_CLIENT_SECRET"
  type  = "SecureString"
  value = aws_cognito_user_pool_client.app.client_secret
}
