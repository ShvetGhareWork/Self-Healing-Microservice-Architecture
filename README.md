# Self-Healing Microservices Architecture & MediCore EHR

> An application-aware, self-healing healthcare microservices platform (**MediCore EHR**) that combines a multi-role Hospital Information System with ML-driven anomaly detection, transactional safety gating, and automated recovery.

[![Java](https://img.shields.io/badge/Java-21-orange)]()
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.x-brightgreen)]()
[![Next.js](https://img.shields.io/badge/Next.js-16-black)]()
[![Python](https://img.shields.io/badge/Python-3.11+-blue)]()
[![License](https://img.shields.io/badge/License-MIT-lightgrey)]()

---

## Overview

Modern microservice systems fail in ways that threshold-based monitoring and blind container restarts cannot handle safely—risking mid-transaction data corruption in stateful domains like patient admissions, clinical orders, and billing.

This project builds an **application-aware self-healing architecture** applied to a full-featured **Hospital Information System (MediCore EHR)**:

- **Domain Platform**: Role-isolated workstations for **Administrators**, **Doctors & Nurses**, **Lab Technicians & Pathologists**, and **Patients**.
- **AI-Assisted Diagnostics**: PDF soft-copy upload, text extraction (Apache PDFBox + Groq AI / deterministic fallback), auto-filled bench results, and in-app PDF viewing/printing.
- **AIOps Self-Healing Control Loop**: A decoupled Python/FastAPI ML Anomaly Detector (`ml-anomaly-detector`) + Telemetry Watcher that monitors Prometheus metrics and gates automated recovery on **in-flight transaction safety** (`HikariCP` active DB connections & active HTTP requests).

---

## Architecture & Services

| Service / Component | Port | Tech Stack | Responsibility |
|---|---|---|---|
| `eureka-server` | `8761` | Spring Cloud Netflix Eureka | Service discovery & registry |
| `api-gateway` | `8080` | Spring Cloud Gateway, Resilience4j | Routing, CORS, Circuit Breakers, `RateLimitGatewayFilter` |
| `identity-service` | `8081` | Spring Boot, JPA, Kafka, JavaMail | Staff & patient auth, JWT, 2FA/TOTP, QR badge tokens, Outbox credential emails |
| `patient-service` | `8082` | Spring Boot, JPA, PostgreSQL | Patient demographics, UHIDs, 10-section intake profiles, documents, AI text/image intake (Groq + fallback) |
| `doctor-service` | `8083` | Spring Boot, JPA, PostgreSQL | Clinician profiles & specialty directory |
| `department-service` | `8084` | Spring Boot, JPA, PostgreSQL | Hospital departments, wards, bed roster |
| `appointment-service` | `8085` | Spring Boot, JPA, PostgreSQL | Scheduling & appointment lifecycle |
| `insurance-service` | `8086` | Spring Boot, JPA, Kafka | Insurance policies, claims adjudication, govt schemes (PM-JAY/ESI/CGHS), billing & guarantors |
| `admin-analytics-service` | `8087` | Spring Boot | Administrative operational telemetry |
| `clinical-service` | `8088` | Spring Boot, Flyway, PDFBox, Groq | Append-only clinical encounters, orders, vitals, lab worklist, pharmacy dispensation, SSE alerts, PDF storage |
| `ml-anomaly-detector` | `8000` | Python, FastAPI, Scikit-learn | Isolation Forest anomaly detection, weekly adaptive thresholds, Prometheus metrics, Telemetry Watcher |
| `frontend` | `3000` | Next.js 16, React 19, Tailwind v4 | Unified EHR Web Client (Landing, Admin, Clinical, Lab, Pharmacy, Insurance, Patient portals) |
| `patient-mobile` | Expo | React Native, Expo, TypeScript | Patient mobile app (login, appointment booking, records & API integration) |
| `postgres-db` | `7777` (`5432`) | PostgreSQL | Database-per-service persistence |
| `kafka` | `9092` | Apache Kafka | Event streaming & transactional outbox relay |
| `prometheus` | `9090` | Prometheus | Actuator & ML detector TSDB scraping |
| `grafana` | `3001` | Grafana | Live AIOps ML Anomaly Detection dashboard |

---

## Completed to Date

### 1. Core Microservices, Gateway & Auth Infrastructure
- **Service Mesh & Gateway**: Eureka discovery, `api-gateway` routing (`/auth/**`, `/patients/**`, `/doctors/**`, `/clinical/**`, `/departments/**`, `/appointments/**`, `/insurance/**`), Resilience4j circuit breakers, and rate limiting.
- **Role-Based Access Control (RBAC)**: JWT authentication + Next.js `middleware.ts` route protection across `ADMIN`, `ADMINISTRATIVE`, `DOCTOR`, `NURSE`, `PATHOLOGIST`, `LAB_TECHNICIAN`, `INSURANCE_COORDINATOR`, and `PATIENT`.
- **Dual Staff Login**:
  - Standard email/username/password & Google OAuth2 (`/login`, `/admin/login`).
  - Point-of-care QR badge camera scanner & manual `Staff ID + Badge Token` authentication (`/clinical/login`).
- **Automated Staff Credential Emails (`identity-service`)**:
  - Transactional Outbox (`staff.created`) → Kafka → idempotent `StaffCredentialEmailConsumer` (single-delivery, duplicate dispatch resolved).
  - Role-specific subjects (`MediCore [ROLE] Credentials — Name (STAFF-ID)`), sender display names, and `X-Entity-Ref-ID` headers so Gmail keeps each worker's email in a separate thread.
  - Responsive EHR-styled HTML email template (horizontal 2-column on desktop, stacked on mobile) with inline `cid:qrcode` badge and downloadable `medicore-qr-<staffId>.png` attachment.

### 2. Unified EHR Design System (`frontend`)
- **Design Tokens (`frontend/lib/ehrTokens.ts`)**: `#F3F4F6` canvas, `#FFFFFF` `rounded-[3px]` flat panels, `#D1D5DB` / `#E5E7EB` crisp `1px` borders, `#1D4ED8` primary clinical blue, `#DC2626` critical/STAT alerts, and `monospace` clinical IDs.
- **Landing Page (`LandingPage.tsx`)**: Redesigned to match the internal EHR workstation aesthetic, featuring a slim gateway header, embedded Hospital Operations Console preview, module cards, security/HIPAA panel, and microservices topology diagram.
- **Admin Console (`/dashboard`, `/admissions`, `/activity`)**: Staff Directory & Provisioning (`AddMedicFormPage`), 4-step Inpatient Admissions & Bed Roster (`AdmissionsPage`), 2FA/TOTP setup, and Audit Logs.

### 3. Clinical Bedside Workstation (`/terminal`)
- **Patient Directory & Charting (`/terminal/workspace/[patientId]`)**:
  - **Overview & Timeline**: Chronological encounter ledger and doctor-nurse clinical flags.
  - **Initial Assessment**: Attending consultation, findings, diagnosis, differential, and treatment plan.
  - **Vitals & Monitoring**: Multi-vital charting (`BP`, `Pulse`, `SpO2`, `Temp`, `RR`) and nurse-to-doctor urgent flags.
  - **Orders & Prescriptions (`ClinicalOrders.tsx`)**: Medication prescriptions (with `MedicineCatalog` autocomplete) and diagnostic requisitions (`LAB_ORDER`, `IMAGING_ORDER`, `PROCEDURE_ORDER`), plus live lab status badges (`ORDERED`, `COLLECTED`, `IN REVIEW`, `VERIFIED`, `REJECTED`), AI condition brief, and **View / Print Soft Copy (PDF)**.
  - **Progress Notes**: Append-only SOAP notes with correction/addendum lineage.
  - **Discharge Summary**: Discharge documentation and follow-up instructions.

### 4. Laboratory & Diagnostics Workstation (`/lab`)
- **Backend (`clinical-service`)**:
  - Flyway `V3` & `V4` migrations extending `clinical_entry` for `LAB_TECHNICIAN` and `PATHOLOGIST` roles (`SPECIMEN_COLLECTION`, `LAB_RESULT`, `PATHOLOGY_REPORT`) and adding `diagnostic_report_document` (`BYTEA` PDF storage).
  - Cross-patient `GET /clinical/v1/diagnostics/worklist` sorted by `STAT` → `URGENT` → `ROUTINE` with computed lifecycle status.
  - `POST /clinical/v1/diagnostics/orders/{orderEntryId}/document` & `GET /clinical/v1/diagnostics/documents/{documentId}` for PDF upload, storage, and inline streaming.
  - **Groq AI + PDFBox Extraction (`DiagnosticPdfExtractorService`)**: Extracts text with Apache PDFBox 3.0.3, calls Groq (`llama-3.1-8b-instant`) for structured analytes (`parameter`, `value`, `unit`, `referenceRange`, `flag`), `clinicalSummary`, and `impression`, with a deterministic `|`-delimited fallback parser.
- **Frontend (`LabWorkstationShell.tsx` & `LabWorkstation.tsx`)**:
  - **Order & Specimen Queue**: Phlebotomy/accessioning with auto-generated `ACC-YYYYMMDD-XXXX` IDs and sample rejection logging.
  - **Bench & Analyzer Entry**: PDF soft-copy upload with AI auto-fill of analyte rows & clinical summary, plus manual/preset (`CBC`, `BMP`) editing.
  - **Pathologist Verification**: Side-by-side review of bench values, abnormal/critical flags, and attached PDF (`DiagnosticPdfModal` with Print Hard Copy & Download Soft Copy) before electronic sign-off.
  - **Completed Reports Archive**: Searchable archive of verified reports.
- **Sample Diagnostic Reports**: Zero-dependency generator (`scripts/generate_sample_diagnostic_pdfs.py`) with 5 ready-to-upload hospital PDFs in `sample-reports/`.

### 5. ML Anomaly Detection & AIOps Control Loop (`ml-anomaly-detector`)
- **FastAPI Detector (`:8000`)**: Trained `IsolationForest` (`contamination=0.05`, threshold `0.620`) benchmarked against rolling z-score, exposing `/health`, `/metadata`, `/predict`, `/recalibrate`, and `/metrics`.
- **Telemetry Watcher (`telemetry_watcher.py`)**: Polls Prometheus Actuator metrics, classifies services as `STATELESS_AUTO_HEAL` vs `STATEFUL_TRANSACTIONAL`, gates automated Docker container restarts on **zero active DB connections (`HikariCP`) & zero in-flight HTTP requests**, enforces 3-cycle confirmation & 180s cooldowns, and escalates stateful anomalies to humans.
- **Observability & Tests**: Grafana AIOps dashboard (`docker/grafana/dashboards/aiops-ml-anomaly-detection.json`) and passing `pytest` suite (`test_generator.py`, `test_stage4_pipeline.py`, `test_stage5_api.py`, `test_watcher_decision.py`).

### 6. Patient Portal & Mobile App Diagnostics Sync (Step 2 Completed)
- **Web Patient Portal (`/portal`) & Mobile App (`patient-mobile/`)**: Styled to match MediCore EHR, surfacing **only** `VERIFIED` (pathologist-attested) lab/imaging results, AI condition summaries, and PDF soft-copy downloads alongside appointments, prescriptions, and vitals.

### 7. Adaptive Weekly Latency & Threshold Training (Step 1 Completed)
- **Continuous Telemetry & Weekly Retraining (`ml-anomaly-detector`)**: Logs per-service Prometheus latency/RPS/HikariCP/5xx telemetry, runs weekly scheduled retraining over healthy trailing 7-day traffic to compute dynamic thresholds (`thresholds_v{week}.json`), and hot-reloads them in `telemetry_watcher.py`.

### 8. Lab & PDF Pipeline Automated Tests (Step 3 Completed)
- **Backend & E2E Verification**: Added `DiagnosticPdfExtractorServiceTest` and `LabDiagnosticsControllerTest` (`clinical-service`), extended `frontend/verify_e2e_all_workflows.mjs` with `workflow11_lab_pdf_lifecycle`, and verified `frontend` production builds (`npm run build`).

### 9. Real-Time Critical Value & STAT Alerts (Step 4 Completed)
- **SSE Alert Pipeline (`clinical-service` + `frontend`)**: Added `ClinicalAlertService` and `ClinicalAlertController` (`/clinical/v1/alerts/stream`, `/recent`, `/{alertId}/acknowledge`). `ClinicalEntryService` automatically emits `STAT_ORDER_DISPATCHED` and `CRITICAL_LAB_RESULT` alerts to targeted clinical/lab roles, rendered live via `ClinicalAlertBell` in both `EhrWorkstationShell` and `LabWorkstationShell`.

### 10. Dedicated Pharmacy / eMAR & Insurance Coordinator Consoles (Step 5 Completed)
- **Pharmacy & eMAR Workstation (`/pharmacy`)**: Added `PHARMACIST` role (`identity-service` + `clinical-service`), Flyway `V5` (`pharmacy_dispensation`), `PharmacyController` (`/clinical/v1/pharmacy/worklist`, `/dispense`), and `PharmacyWorkstation` linking `PRESCRIPTION` items to `MedicineCatalog` stock and nurse `MEDICATION_ADMINISTRATION` counts.
- **Insurance & Billing Workstation (`/insurance`)**: Added `InsuranceClaim`, `GovernmentSchemeRecord`, `BillingAccount`, and `InsuranceController` (`/insurance/v1/claims/*`, `/policies`, `/schemes`, `/billing-accounts`) with `InsuranceWorkstation` for pre-authorizations, claim verification, and billing settlements.

### 11. Comprehensive 10-Section Patient Admission & AI Smart Intake
- **Full Patient Record Schema**: Extended `patient-service` (`Patient`, `PatientDocument`, `/patients/{id}/full-profile`, `/patients/{id}/documents`), `identity-service` (`bloodGroup` persistence), `clinical-service` (Flyway `V6` `admission_metadata`), and `insurance-service` (schemes & financial guarantors).
- **10-Section Admission Wizard + AI Auto-Fill (`ComprehensiveAdmissionModal.tsx`)**: Includes **Emergency Fast-Track Mode**, **AI Text Auto-Fill Drop Box** (`/patients/ai-extract/text`), and **AI Medical Image / Scan Dropzone** (`/patients/ai-extract/image` via Groq Vision) populating all 10 sections and syncing to `PatientOverview.tsx`.

### 12. Hybrid AI Remediation Agent & Incident Console (Step 6 Completed)
- **Groq Cloud LLM (`llama-3.3-70b-versatile`) + PHI Redaction (`ml-anomaly-detector/src/remediation/`)**: Configured Groq Cloud inference as primary (with optional local `Ollama` and deterministic fallback) wired to the Telemetry Watcher for escalated / `STATEFUL_TRANSACTIONAL` failures (`/remediation/analyze`, `/remediation/drafts`, `/remediation/drafts/{id}/approve`). All log excerpts are scrubbed via `redact_phi()` before leaving the cluster so no patient identifiers (MRN/UHID, names, emails, phones, IDs, tokens) are sent to external LLMs.
- **AI Self-Healing & Incident Remediation Console (`/remediation`)**: Built a live administrative UI showing **Errors & AI Solutions** (with one-click **Approve & Apply Fix** and **+ Analyze Incident**) alongside the **Live Watcher Activity** stream.

### 13. Kubernetes (`k3s`), K8s Recovery Executor & AWS EC2 Cloud Deployment (Step 7 Completed)
- **Kubernetes Manifests & In-Cluster RBAC (`k8s/`)**: Packaged all 10 Spring Boot microservices, `frontend`, `postgres-db`, `kafka` (KRaft), `prometheus`, `grafana`, and `ml-anomaly-detector` in `k8s/` with `ServiceAccount` + `Role` + `RoleBinding` (`medicore-watcher-sa`) and JVM tuning (`-Xms96m -Xmx192m -XX:+UseSerialGC`).
- **`KubernetesRecoveryExecutor` (`src/watcher/k8s_executor.py`)**: Wired the Watcher to the Kubernetes API (in-cluster config) to recycle unhealthy `STATELESS_AUTO_HEAL` Pods (`delete pod`) while escalating `STATEFUL_TRANSACTIONAL` services to the AI Remediation Agent.
- **AWS EC2 (`t3.large` + `k3s`) One-Command Cloud Deployment (`scripts/deploy-aws-k3s.sh` & `docs/kubernetes-guide.md`)**: Verified all **16/16 Pods `1/1 Running`** on AWS EC2 with `ollama:qwen2.5-coder:1.5b`, native Pod crash self-healing, and AWS cost-protection guardrails (`AWS Budgets`, `Cost Anomaly Detection`, `CloudWatch` billing alarm, and `T3 Standard`).

### 14. Distributed Tracing, Centralized Logging & Security Hardening (Step 8 Completed)
- **OpenTelemetry + Jaeger (`pom.xml`, `k8s/08-tracing-logging.yaml`)**: Added `micrometer-tracing-bridge-otel` and `opentelemetry-exporter-otlp` across all 10 Spring Boot services plus FastAPI OTLP instrumentation in `ml-anomaly-detector`, exporting traces to Jaeger (`NodePort 30686`).
- **Centralized Logging (`Loki` + `Promtail` + `Grafana` Provisioning)**: Deployed `Loki` (`3100`) and `Promtail` (`DaemonSet`) with `traceId`/`spanId` log correlation and pre-provisioned Prometheus/Loki/Jaeger datasources in `k8s/05-observability-ml.yaml`.
- **Security Hardening & Resilience Verification**: Added `@PostConstruct validateJwtSecretInProd()` in `JwtAuthGatewayFilter`, automated `JWT_SECRET_KEY` generation and `nip.io` TLS secret provisioning in `scripts/deploy-aws-k3s.sh`, and added `scripts/verify-step8-resilience.py`.

### 15. Chaos Engineering & MTTD / MTTR Benchmarking (Step 9 Completed)
- **Live Kubernetes Chaos Harness (`scripts/chaos_benchmark.py`)**: Measures Pod crash recovery MTTD/MTTR, HTTP burst Watcher detection latency, and `STATEFUL_TRANSACTIONAL` Pod preservation + AI remediation draft generation, exporting `docs/benchmarks/step9_report.md` and `step9_results.json`.
- **Comparative ML vs. Baseline Evaluation (`ml-anomaly-detector/scripts/benchmark_comparison.py`)**: Benchmarks IsolationForest + adaptive thresholds against Static Z-Score and Reactive Kubernetes Crash-Only baselines (`Precision`, `Recall`, `F1`, `FPR`).

---

## Important Steps Yet to Be Completed (Serial Execution Order)

Steps 1–9 are complete. Proceed through the remaining steps in exact numerical order:

1. ~~**Step 1 — Adaptive Weekly Latency & Threshold Training (`ml-anomaly-detector`)**~~ *(Completed)*
2. ~~**Step 2 — Patient Portal & Mobile App Diagnostics Sync (`/portal` & `patient-mobile`)**~~ *(Completed)*
3. ~~**Step 3 — Lab & PDF Pipeline Automated Tests (`clinical-service` + `frontend`)**~~ *(Completed)*
4. ~~**Step 4 — Real-Time Critical Value & STAT Alerts**~~ *(Completed)*
5. ~~**Step 5 — Dedicated Pharmacy / eMAR & Insurance Coordinator Consoles**~~ *(Completed)*
6. ~~**Step 6 — Local-Model AI Remediation Agent (Actual Self-Healing Code Agent)**~~ *(Completed)*
7. ~~**Step 7 — Kubernetes Manifests, `k3s`, K8s Recovery Executor & AWS EC2 Deployment**~~ *(Completed)*
8. ~~**Step 8 — Distributed Tracing, Centralized Logging & Security Hardening**~~ *(Completed)*
9. ~~**Step 9 — Chaos Engineering & MTTD / MTTR Benchmarking**~~ *(Completed)*
10. **Step 10 — Lowest-Cost AWS Production Deployment**:
    - Deploy the full stack on AWS using the cost-optimized single-node architecture below (`~$12–$25/mo`), migrating diagnostic PDFs to S3 Standard-IA.
11. **Step 11 — IEEE Research Paper & Final Architecture Diagrams**:
    - Complete the IEEE paper writeup with empirical MTTD/MTTR/FPR benchmark tables, weekly adaptive threshold results, and updated `/docs/architecture.drawio`.

---

## Lowest-Cost AWS Deployment Plan

To host the full stack on AWS at the **lowest possible monthly cost** (avoiding expensive managed EKS control planes at ~$73/mo and NAT Gateways at ~$32+/mo each):

| Layer | Lowest-Cost AWS Choice | Why / Cost Optimization | Est. Cost / Mo |
|---|---|---|---|
| **Compute (Backend + Watcher)** | Single **EC2 `t4g.medium` (ARM64) or `t3.medium`** (Spot or 1-Yr Savings Plan) running **Docker Compose** or **k3s** | Runs all Spring Boot microservices + FastAPI detector + Kafka + Prometheus/Grafana in one public-subnet VPC (no NAT Gateway needed) | **~$10–$22** (Spot) |
| **Database** | Containerized PostgreSQL on **EBS `gp3`** (or **RDS `db.t4g.micro` Free Tier** for 12 months) | Avoids RDS multi-AZ charges; use automated `pg_dump` cron to S3 | **$0–$2** |
| **Frontend (`Next.js`)** | **S3 + CloudFront** (static export) or **Nginx reverse proxy** on the same EC2 with Let's Encrypt TLS | Zero extra compute cost when reverse-proxied; CloudFront Free Tier covers 1 TB/mo | **$0** |
| **Diagnostic PDFs** | **AWS S3 Standard-IA** (with presigned URLs) | Offloads `BYTEA` blobs from Postgres for ~$0.0125/GB | **<$0.50** |
| **Container Registry** | **GitHub Container Registry (`ghcr.io`)** or **AWS ECR** (500 MB free) | Free private image hosting | **$0** |
| **Total Estimated Cost** | | **~$12–$25 / month** (or **<$5/mo** on Free Tier demo) | |

---

## Suggested Future Improvements
1. **HL7 FHIR R4 Interoperability**: Expose `/fhir/r4/Patient`, `/Observation`, and `/DiagnosticReport` endpoints in `clinical-service` for standards-compliant hospital & external lab exchange.
2. **S3 / MinIO Object Storage for PDFs**: Migrate `diagnostic_report_document.pdf_bytes` from Postgres `BYTEA` to S3/MinIO pre-signed URLs as report volume grows.
3. **ML-Gated Canary Rollbacks**: Connect `ml-anomaly-detector` to CI/CD so any anomaly spike after a deployment automatically triggers a rollback.
4. **Tamper-Evident Hash-Chained Audit Logs**: Chain cryptographic hashes across `AdminAuditLog` and `clinical_entry` records for verifiable HIPAA audit integrity.
5. **Load & Resilience Testing (`k6` / `JMeter`)**: Stress-test `RateLimitGatewayFilter`, Resilience4j circuit breakers, and HikariCP pools to calibrate anomaly detector thresholds.

---

## Quick Start

### 1. Environment Configuration
Create or update `.env` in the repository root:
```env
DB_USERNAME=postgres
DB_PASSWORD=shvetpass
JWT_SECRET_KEY=<your-base64-or-hex-secret>
GROQ_API_KEY=<your-groq-api-key>
MAIL_USERNAME=<smtp-email>
MAIL_PASSWORD=<smtp-app-password>
```

### 2. Start Backend & Infrastructure
```bash
docker compose up -d
```

### 3. Start Frontend (`MediCore EHR`)
```bash
cd frontend
npm install
npm run dev
```

### 4. Access Portals & Dashboards
- **Landing Page**: [http://localhost:3000](http://localhost:3000)
- **Admin Console**: [http://localhost:3000/dashboard](http://localhost:3000/dashboard) (Login: `/admin/login`)
- **Clinical Bedside Terminal**: [http://localhost:3000/terminal](http://localhost:3000/terminal) (Login: `/clinical/login`)
- **Laboratory & Diagnostics Workstation**: [http://localhost:3000/lab](http://localhost:3000/lab) (Login: `/clinical/login`)
- **Pharmacy & eMAR Workstation**: [http://localhost:3000/pharmacy](http://localhost:3000/pharmacy) (Login: `/clinical/login`)
- **Insurance & Billing Workstation**: [http://localhost:3000/insurance](http://localhost:3000/insurance) (Login: `/clinical/login`)
- **Patient Portal**: [http://localhost:3000/portal](http://localhost:3000/portal)
- **ML Anomaly Detector**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Prometheus**: [http://localhost:9090](http://localhost:9090) | **Grafana**: [http://localhost:3001](http://localhost:3001)

---

## Evaluation Metrics

The system is benchmarked against a traditional reactive-only baseline (Kubernetes-native restart-on-crash) using:

- **MTTD** — Mean Time to Detect
- **MTTR** — Mean Time to Recover
- **False Positive Rate** — unnecessary recovery actions triggered
- **Precision / Recall / F1** — anomaly detector accuracy against labeled fault-injection runs

---

## Roadmap

- [x] Core microservices with Actuator-based health checkpoints
- [x] Kafka/Redis telemetry pipeline into Prometheus
- [x] Anomaly detector (baseline: rolling z-score + calibrated Isolation Forest)
- [x] Decision Engine with auto-heal / alert-only classification & in-flight safety gating
- [x] Recovery Executor (Docker container restart & Kubernetes reconciliation primitives)
- [x] Grafana dashboard for live demo (MediCore AIOps ML Anomaly Detection & Control Plane)
- [ ] Chaos-engineering test suite and MTTD/MTTR benchmarking
- [ ] IEEE paper writeup

---

## References

This project builds on and differentiates itself from existing literature on self-healing microservices, including work on AWS/PostgreSQL insurance platforms, AI-enhanced self-healing Kubernetes, and AI-driven fault prediction for Java microservices. See [`/docs/literature-review.md`](./docs/literature-review.md) for the full comparative table and identified research gaps this project addresses.

---

## License

This project is licensed under the MIT License — see [`LICENSE`](./LICENSE) for details.

## Author
**Shvet Santosh Ghare** — Final-year B.E. Computer Engineering, Universal College of Engineering, University of Mumbai ([GitHub: Shvet21](https://github.com/Shvet21))
