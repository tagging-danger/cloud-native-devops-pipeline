# Cloud-Native DevOps Pipeline

[![DevOps CI Pipeline](https://github.com/tagging-danger/cloud-native-devops-pipeline/actions/workflows/ci.yml/badge.svg)](https://github.com/tagging-danger/cloud-native-devops-pipeline/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

An end-to-end **DevOps portfolio project** built around a zero-dependency Node.js Task & Observability Microservice, demonstrating CI/CD automation, containerization, security scanning, Infrastructure as Code (IaC), configuration management, Kubernetes orchestration, and Prometheus monitoring.

---

## Architecture

```mermaid
flowchart LR
    Dev["Developer Push"] --> GH["GitHub Actions / Jenkins CI"]
    GH --> Test["Lint & Integration Tests"]
    GH --> IaC["Terraform & K8s YAML Validation"]
    GH --> Scan["Docker Build + Trivy Scan"]
    Scan --> Reg["Container Registry (GHCR / AWS ECR)"]
    TF["Terraform (AWS VPC, Subnet, SG, ECR, EC2)"] --> Host["Ubuntu EC2 Host"]
    Ans["Ansible Playbook"] --> Host
    Reg --> K8s["Kubernetes (Deployment, Probes, Service, HPA)"]
    Reg --> Host
    Prom["Prometheus"] -->|"Scrapes /metrics"| K8s
```

---

## Tech Stack & DevOps Capabilities

| Layer | Tools & Practices Demonstrated |
| --- | --- |
| **Application** | Node.js 22 (zero external runtime dependencies), REST API (`/api/tasks`), graceful `SIGTERM`/`SIGINT` shutdown |
| **Observability** | Liveness (`/healthz`), Readiness (`/readyz`), Prometheus metrics (`/metrics`), `monitoring/prometheus.yml` |
| **Containerization** | Non-root `node:22-alpine` `Dockerfile`, `.dockerignore`, Docker `HEALTHCHECK`, `docker-compose.yml` |
| **CI/CD & DevSecOps** | GitHub Actions (`.github/workflows/ci.yml`) + `Jenkinsfile` with Trivy vulnerability scanning & GHCR publishing |
| **Kubernetes** | `Namespace`, `ConfigMap`, `Deployment` (rolling updates, probes, resource limits, read-only rootfs), `Service`, `HPA` |
| **Infrastructure as Code** | Terraform (`terraform/`) provisioning AWS VPC, Public Subnet, IGW, Route Table, Security Group, ECR (scan-on-push), EC2 |
| **Config Management** | Ansible (`ansible/playbook.yml`) configuring Docker, deploying the container, and verifying `/healthz` |

---

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Service metadata and available routes |
| `GET` | `/healthz` | Kubernetes / Docker liveness probe |
| `GET` | `/readyz` | Kubernetes readiness probe (`503` during graceful shutdown) |
| `GET` | `/metrics` | Prometheus metrics (`http_requests_total`, `tasks_created_total`, `tasks_active`, `process_uptime_seconds`) |
| `GET` | `/api/tasks` | List all tasks |
| `POST` | `/api/tasks` | Create a task (`title`, optional `priority`: `low` \| `medium` \| `high`) |
| `PATCH` | `/api/tasks/:id` | Update `title`, `priority`, or `completed` status |
| `DELETE` | `/api/tasks/:id` | Delete a task |

---

## Quick Start

### 1. Run & Test Locally (Node.js >= 20)

```bash
git clone https://github.com/tagging-danger/cloud-native-devops-pipeline.git
cd cloud-native-devops-pipeline

npm run lint
npm test
npm start
```

### 2. Run with Docker Compose + Prometheus

```bash
docker compose up --build
```

* API: `http://localhost:3000/healthz`
* Prometheus: `http://localhost:9090`

### 3. Deploy to Kubernetes

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
kubectl -n devops-demo get pods,svc,hpa
```

### 4. Provision AWS Infrastructure with Terraform

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform plan
terraform apply
```

### 5. Configure Host with Ansible

```bash
cd ansible
cp inventory.ini.example inventory.ini
# Update inventory.ini with the EC2 public IP from Terraform outputs
ansible-playbook -i inventory.ini playbook.yml
```

---

## Author

**Pratham Nagpure** — [GitHub](https://github.com/tagging-danger) · [Portfolio](https://prathham.netlify.app/)
