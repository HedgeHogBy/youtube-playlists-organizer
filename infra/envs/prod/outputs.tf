output "artifact_registry_url" {
  description = "Docker repository URL for pushing images"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.docker.repository_id}"
}

output "back_end_service_url" {
  description = "Cloud Run URL for the NestJS back-end (set as BACKEND_INTERNAL_URL in GitHub Actions variables)"
  value       = google_cloud_run_v2_service.back_end.uri
}

output "front_end_service_url" {
  description = "Cloud Run URL for the Next.js front-end"
  value       = google_cloud_run_v2_service.front_end.uri
}

output "cloud_sql_connection_name" {
  description = "Cloud SQL instance connection name (when create_cloud_sql = true)"
  value       = var.create_cloud_sql ? google_sql_database_instance.mysql[0].connection_name : null
}
