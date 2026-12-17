# GCP Cloud Run Infrastructure (Terraform)

This directory contains the Terraform Infrastructure-as-Code (IaC) configuration for deploying **YouTube Playlist Organizer** to **Google Cloud Run** with **MySQL**.

## Directory Structure

- `bootstrap/`: One-time setup for enabling required GCP APIs, creating the remote Terraform state GCS bucket, and configuring keyless GitHub Actions Workload Identity Federation (WIF).
- `envs/prod/`: Production environment resources:
  - **Artifact Registry** Docker repository (`youtube-playlists-organizer`) with automatic cleanup policy (keeps last 10 images).
  - **Service Accounts & IAM** (`ypo-back-end-sa`, `ypo-front-end-sa`) following least-privilege access.
  - **Secret Manager** secret containers (`ypo-database-url`, `ypo-jwt-secret`, `ypo-token-encryption-secret`, `ypo-google-client-id`, `ypo-google-client-secret`, `ypo-gemini-api-key`, `ypo-anthropic-api-key`, `ypo-openai-api-key`).
  - **Cloud SQL for MySQL 8.0** (`ypo-mysql-prod`, optional via `create_cloud_sql = true`, defaults to `db-f1-micro`; set `create_cloud_sql = false` if using TiDB Serverless or Aiven free MySQL).
  - **Cloud Run Job** (`ypo-db-migrate`) that reuses the `back-end` Docker image to run `npx prisma migrate deploy` before each release.
  - **Cloud Run Services** (`ypo-back-end` and `ypo-front-end`) configured with scale-to-zero (`min_instance_count = 0`), 300s request timeout for long AI categorization requests, and `/healthz` probes.

## Deployment Workflow

### 1. Bootstrap (One-Time)

```bash
cd infra/bootstrap
terraform init
terraform apply \
  -var="project_id=YOUR_GCP_PROJECT_ID" \
  -var="github_repository=YOUR_GITHUB_OWNER/youtube-playlists-organizer"
```

Record the outputs (`tfstate_bucket`, `gcp_wif_provider`, `gcp_deploy_sa`) and configure them as GitHub Repository Variables (`GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`, `GCP_DEPLOY_SA`).

> [!NOTE]
> The WIF OIDC provider restricts token exchange to `refs/heads/main` in your repository. When making the repository public, enable GitHub branch protection on `main` and require maintainer approval for workflows triggered by external pull requests.

### 2. Provision Production Infrastructure

```bash
cd ../envs/prod
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your project_id and frontend_url
terraform init
terraform apply
```

### 3. Populate Secret Values (Out-of-Band from Terraform State)

Secret values are intentionally never stored in Terraform state. Add them once via `gcloud`:

```bash
printf "%s" "mysql://..." | gcloud secrets versions add ypo-database-url --data-file=-
printf "%s" "$(openssl rand -base64 32)" | gcloud secrets versions add ypo-jwt-secret --data-file=-
printf "%s" "$(openssl rand -base64 32)" | gcloud secrets versions add ypo-token-encryption-secret --data-file=-
printf "%s" "YOUR_GOOGLE_CLIENT_ID" | gcloud secrets versions add ypo-google-client-id --data-file=-
printf "%s" "YOUR_GOOGLE_CLIENT_SECRET" | gcloud secrets versions add ypo-google-client-secret --data-file=-
printf "%s" "YOUR_GEMINI_API_KEY" | gcloud secrets versions add ypo-gemini-api-key --data-file=-
printf "%s" "optional-or-placeholder" | gcloud secrets versions add ypo-anthropic-api-key --data-file=-
printf "%s" "optional-or-placeholder" | gcloud secrets versions add ypo-openai-api-key --data-file=-
```

### 4. Continuous Deployment via GitHub Actions

Once `BACKEND_INTERNAL_URL` is set in GitHub Repository Variables (from `terraform output back_end_service_url`), every push to `main` automatically runs quality gates, builds the 2 Docker images (`back-end` and `front-end`), executes the `ypo-db-migrate` Cloud Run Job, and deploys both services.
