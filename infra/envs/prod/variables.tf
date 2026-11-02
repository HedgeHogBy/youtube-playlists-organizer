variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "region" {
  description = "GCP Region for Cloud Run, Artifact Registry, and Cloud SQL"
  type        = string
  default     = "europe-west1"
}

variable "gar_repository_id" {
  description = "Artifact Registry Docker repository ID"
  type        = string
  default     = "youtube-playlists-organizer"
}

variable "frontend_url" {
  description = "Public origin URL of the application (e.g. https://playlists.example.com)"
  type        = string
}

variable "create_cloud_sql" {
  description = "Whether to provision a managed Cloud SQL for MySQL 8 instance (set false if using TiDB Serverless / Aiven)"
  type        = bool
  default     = true
}

variable "cloud_sql_tier" {
  description = "Cloud SQL machine tier (db-f1-micro is the smallest shared-core instance)"
  type        = string
  default     = "db-f1-micro"
}

variable "back_end_image" {
  description = "Initial container image for the back-end Cloud Run service and migration job"
  type        = string
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}

variable "front_end_image" {
  description = "Initial container image for the front-end Cloud Run service"
  type        = string
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}

variable "cost_threshold_usd" {
  description = "Server-enforced AI categorization cost confirmation threshold in USD"
  type        = string
  default     = "1.0"
}

variable "max_videos_per_analysis" {
  description = "Maximum videos accepted in a single AI categorization request"
  type        = string
  default     = "500"
}
