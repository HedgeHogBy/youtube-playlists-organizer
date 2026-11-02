# 1. Artifact Registry Docker Repository
resource "google_artifact_registry_repository" "docker" {
  location      = var.region
  repository_id = var.gar_repository_id
  description   = "Docker images for YouTube Playlist Organizer (front-end and back-end)"
  format        = "DOCKER"

  cleanup_policies {
    id     = "keep-recent-10"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }
}

# 2. Dedicated Runtime Service Accounts (Least Privilege)
resource "google_service_account" "back_end_runtime" {
  account_id   = "ypo-back-end-sa"
  display_name = "YPO Back-End Cloud Run Service Account"
}

resource "google_service_account" "front_end_runtime" {
  account_id   = "ypo-front-end-sa"
  display_name = "YPO Front-End Cloud Run Service Account"
}

# 3. Secret Manager Containers (Secret values are populated via `gcloud secrets versions add`, never stored in Terraform state)
locals {
  backend_secrets = [
    "ypo-database-url",
    "ypo-jwt-secret",
    "ypo-token-encryption-secret",
    "ypo-google-client-id",
    "ypo-google-client-secret",
    "ypo-gemini-api-key",
    "ypo-anthropic-api-key",
    "ypo-openai-api-key",
  ]
}

resource "google_secret_manager_secret" "secrets" {
  for_each  = toset(local.backend_secrets)
  secret_id = each.value

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_iam_member" "back_end_secret_access" {
  for_each  = google_secret_manager_secret.secrets
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.back_end_runtime.email}"
}

# 4. Optional Managed Cloud SQL for MySQL 8.0 Instance
resource "google_sql_database_instance" "mysql" {
  count               = var.create_cloud_sql ? 1 : 0
  name                = "ypo-mysql-prod"
  database_version    = "MYSQL_8_0"
  region              = var.region
  deletion_protection = true

  settings {
    tier              = var.cloud_sql_tier
    availability_type = "ZONAL"
    disk_autoresize   = true
    disk_size         = 10
    disk_type         = "PD_SSD"

    backup_configuration {
      enabled            = true
      binary_log_enabled = false
      start_time         = "03:00"
    }
  }
}

resource "google_sql_database" "app_db" {
  count    = var.create_cloud_sql ? 1 : 0
  name     = "youtube_playlists_organizer"
  instance = google_sql_database_instance.mysql[0].name
  charset  = "utf8mb4"
}

resource "google_project_iam_member" "back_end_cloudsql_client" {
  count   = var.create_cloud_sql ? 1 : 0
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.back_end_runtime.email}"
}

# 5. Cloud Run Job: Prisma Database Migrations (reuses the back-end Docker image)
resource "google_cloud_run_v2_job" "db_migrate" {
  name     = "ypo-db-migrate"
  location = var.region

  template {
    template {
      service_account = google_service_account.back_end_runtime.email
      max_retries     = 1
      timeout         = "300s"

      dynamic "volumes" {
        for_each = var.create_cloud_sql ? [1] : []
        content {
          name = "cloudsql"
          cloud_sql_instance {
            instances = [google_sql_database_instance.mysql[0].connection_name]
          }
        }
      }

      containers {
        image   = var.back_end_image
        command = ["npx", "prisma", "migrate", "deploy"]

        dynamic "volume_mounts" {
          for_each = var.create_cloud_sql ? [1] : []
          content {
            name       = "cloudsql"
            mount_path = "/cloudsql"
          }
        }

        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.secrets["ypo-database-url"].secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].template[0].containers[0].image,
    ]
  }
}

# 6. Cloud Run Service: Back-End (NestJS 11)
resource "google_cloud_run_v2_service" "back_end" {
  name     = "ypo-back-end"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.back_end_runtime.email
    timeout         = "300s"

    scaling {
      min_instance_count = 0
      max_instance_count = 5
    }

    dynamic "volumes" {
      for_each = var.create_cloud_sql ? [1] : []
      content {
        name = "cloudsql"
        cloud_sql_instance {
          instances = [google_sql_database_instance.mysql[0].connection_name]
        }
      }
    }

    containers {
      image = var.back_end_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle = true
      }

      dynamic "volume_mounts" {
        for_each = var.create_cloud_sql ? [1] : []
        content {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "FRONTEND_URL"
        value = var.frontend_url
      }
      env {
        name  = "GOOGLE_CALLBACK_URL"
        value = "${trimsuffix(var.frontend_url, "/")}/api/auth/google/callback"
      }
      env {
        name  = "COST_THRESHOLD_USD"
        value = var.cost_threshold_usd
      }
      env {
        name  = "MAX_VIDEOS_PER_ANALYSIS"
        value = var.max_videos_per_analysis
      }

      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-database-url"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "JWT_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-jwt-secret"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "TOKEN_ENCRYPTION_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-token-encryption-secret"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "GOOGLE_CLIENT_ID"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-google-client-id"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "GOOGLE_CLIENT_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-google-client-secret"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "GEMINI_API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-gemini-api-key"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "ANTHROPIC_API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-anthropic-api-key"].secret_id
            version = "latest"
          }
        }
      }
      env {
        name = "OPENAI_API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["ypo-openai-api-key"].secret_id
            version = "latest"
          }
        }
      }

      startup_probe {
        http_get {
          path = "/healthz"
          port = 8080
        }
        initial_delay_seconds = 2
        period_seconds        = 5
        failure_threshold     = 6
      }

      liveness_probe {
        http_get {
          path = "/healthz"
          port = 8080
        }
        period_seconds = 30
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image,
    ]
  }
}

resource "google_cloud_run_v2_service_iam_member" "back_end_public_invoker" {
  name     = google_cloud_run_v2_service.back_end.name
  location = google_cloud_run_v2_service.back_end.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# 7. Cloud Run Service: Front-End (Next.js 15 Standalone)
resource "google_cloud_run_v2_service" "front_end" {
  name     = "ypo-front-end"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.front_end_runtime.email
    timeout         = "300s"

    scaling {
      min_instance_count = 0
      max_instance_count = 5
    }

    containers {
      image = var.front_end_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle = true
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "BACKEND_INTERNAL_URL"
        value = google_cloud_run_v2_service.back_end.uri
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image,
    ]
  }
}

resource "google_cloud_run_v2_service_iam_member" "front_end_public_invoker" {
  name     = google_cloud_run_v2_service.front_end.name
  location = google_cloud_run_v2_service.front_end.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}
