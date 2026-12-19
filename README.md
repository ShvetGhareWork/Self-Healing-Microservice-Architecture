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
| `patient-service` | `8082` | Spring Boot, JPA, PostgreSQL | Patient demographics, `PT-YYYY-XXXX` MRNs, inpatient admissions |
| `doctor-service` | `8083` | Spring Boot, JPA, PostgreSQL | Clinician profiles & specialty directory |
| `department-service` | `8084` | Spring Boot, JPA, PostgreSQL | Hospital departments, wards, bed roster |
| `appointment-service` | `8085` | Spring Boot, JPA, PostgreSQL | Scheduling & appointment lifecycle |
| `insurance-service` | `8086` | Spring Boot, JPA, Kafka | Insurance policies & pre-authorizations |
| `admin-analytics-service` | `8087` | Spring Boot | Administrative operational telemetry |
| `clinical-service` | `8088` | Spring Boot, Flyway, PDFBox, Groq | Append-only clinical encounters, orders, vitals, lab worklist, PDF storage & AI extraction |
| `ml-anomaly-detector` | `8000` | Python, FastAPI, Scikit-learn | Isolation Forest anomaly detection, Prometheus metrics, Telemetry Watcher |
| `frontend` | `3000` | Next.js 16, React 19, Tailwind v4 | Unified EHR Web Client (Landing, Admin, Clinical, Lab, Patient portals) |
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

---

## Important Steps Yet to Be Completed

### 1. Clinical & Portal Loop Closure
- [ ] **Patient Portal Diagnostic Reports (`/portal` & `patient-mobile`)**: Surface **only** `VERIFIED` (pathologist-attested) diagnostic reports, AI condition summaries, and PDF download/print access in `PatientPortal.tsx` and the mobile app.
- [ ] **Real-Time Critical Value & STAT Alerts**: Add WebSocket/SSE or Kafka-backed live notifications to alert attending doctors and nurses immediately when a `CRITICAL` lab result is verified or a `STAT` order is dispatched.
- [ ] **Dedicated Pharmacy & eMAR Queue**: Add a pharmacist dispensation worklist for `PRESCRIPTION` entries (linking `MedicineCatalog` stock/dispensing to nurse `MEDICATION_ADMINISTRATION`).
- [ ] **Dedicated Insurance Coordinator Console**: Build the `INSURANCE_COORDINATOR` UI for claims verification, pre-authorization approvals, and billing settlement.

### 2. Automated Testing & E2E Coverage
- [ ] **Lab & PDF Pipeline Tests (`clinical-service`)**: Add JUnit/MockMvc & integration tests for `LabDiagnosticsController`, `DiagnosticPdfExtractorService` (Groq mock + fallback parser), and Flyway `V3`/`V4` migrations.
- [ ] **Update E2E Smoke Suite (`frontend/verify_e2e_all_workflows.mjs`)**: Extend the Playwright/Node E2E suite to cover the full diagnostics lifecycle (`Doctor Order → Specimen Collection → PDF Upload & AI Auto-Fill → Pathologist Sign-Off → Doctor PDF View`).
- [ ] **Frontend Production Build Check**: Run `npm run build` across all routes including `/lab` and verify zero ESLint/Next.js build warnings.

### 3. Kubernetes, Chaos Engineering & Benchmarking (Thesis / Research Core)
- [ ] **Kubernetes Manifests & Helm Charts (`k8s/`, `helm-chart/`)**: Package all 10+ microservices, Postgres, Kafka, Prometheus, Grafana, and `ml-anomaly-detector` for Kubernetes deployment.
- [ ] **Kubernetes Recovery Executor**: Wire the Watcher's Recovery Executor to the Kubernetes API (`delete pod` / `scale replicas`) in addition to the current Docker container restart executor.
- [ ] **Chaos Engineering & Evaluation Suite**: Run controlled fault-injection experiments (Chaos Mesh / LitmusChaos) and benchmark **MTTD**, **MTTR**, **False Positive Rate**, and **Precision / Recall / F1** against a reactive Kubernetes-native baseline.
- [ ] **Distributed Tracing & Centralized Logging**: Integrate OpenTelemetry/Jaeger tracing and Loki/ELK log aggregation across `api-gateway` and domain services.

### 4. Production Hardening & Documentation
- [ ] **Secrets & Security Hardening**: Remove fallback default JWT secrets in `application.yaml`/`docker-compose.yml` for production profiles, enforce HTTPS/mTLS, and verify `RateLimitGatewayFilter` under load.
- [ ] **IEEE Research Paper & Architecture Diagrams**: Complete the IEEE paper writeup with empirical MTTD/MTTR/FPR benchmark tables and updated architecture diagrams (`/docs/architecture.drawio`).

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
