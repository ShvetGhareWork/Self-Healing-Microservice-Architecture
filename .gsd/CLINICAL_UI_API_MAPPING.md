# Clinical UI–API Integration Mapping

> **Status:** Implementation-Ready Analysis  
> **Scope:** Clinical Microservice (`clinical-service`), Patient Service (`patient-service`), Identity Service (`identity-service`), and Next.js Clinical Frontend.  
> **Baseline Contracts:** `.gsd/SPEC.md`, `.gsd/API.md`, `.gsd/DOMAIN.md`, `.gsd/DATABASE.md`.

---

## 1. Executive Summary & Design Principles

This document establishes the authoritative mapping between the nine Clinical reference UI screens (from the leader's Clinical Worker Portal specifications in `implementation_plan_overall` and point-of-care station components in `frontend/app/clinical`) and the implemented backend microservice APIs.

### Core Architectural Guardrails
1. **Append-Only Immutability:** Clinical entries are never updated (`PUT`) or deleted (`DELETE`) in place. Every correction appends a new signed entry linked to the original root (`POST /clinical/v1/entries/{rootEntryId}/corrections`) with optimistic predecessor checking.
2. **Zero In-Memory Draft Persistence in Backend:** The backend has no persisted drafts. "Save & Sign" is an atomic commit. The frontend holds uncommitted form state in local React state until submitted.
3. **Role Enforcement on Server:** 
   - `DOCTOR`: Consultation, findings, diagnosis, differentials, treatment plans, SOAP notes, prescriptions, clinical orders (lab/imaging/procedure), referrals, follow-ups, discharge summary, and flag responses.
   - `NURSE`: Vitals observation, medication administration, nursing notes, fluid I/O, incidents, handover notes, and Flag for Doctor. Nurses cannot create or mutate diagnoses, orders, or prescriptions.
4. **Data Ownership & Boundary Separation:**
   - `Patient Service` owns patient master demographics (`GET /patients/{id}`, `GET /patients`).
   - `Clinical Service` owns clinical episodes (`ClinicalEncounter`) and clinical care entries (`ClinicalEntry`), referencing `patientServiceId`.
   - Clinical Service does not duplicate demographics, hospital admissions, beds, wards, or operational discharge lifecycle.
5. **No V1 Assignment Restrictions:** DOCTOR and NURSE roles can read Clinical records for all patients in V1.

---

## 2. Nine-Screen UI–API Mapping

| Screen # | Screen Name & Purpose | Primary Actor | Existing Frontend Route / Component | Required Data & Owning Service | Existing Backend Endpoint(s) | Supported Actions Today | Integration Gaps & Specification Conflicts |
|---|---|---|---|---|---|---|---|
| **1** | **Bedside Terminal Lock & Authenticate**<br>Point-of-care workstation lock screen with QR badge scanning, manual PIN/Token entry, and inactivity protection. | Shared (Doctor & Nurse) | `/clinical/login` ([page.tsx](file:///d:/Sem7-Project/Self-Healing-Microservice-Architecture/frontend/app/clinical/login/page.tsx)), `/terminal` ([ClinicalTerminal.tsx](file:///d:/Sem7-Project/Self-Healing-Microservice-Architecture/frontend/components/clinical/ClinicalTerminal.tsx)) | Staff ID, Badge Token, Signed JWT (`identity-service`) | `POST /auth/badge-login` | • QR video scan & badge token parsing<br>• Manual staff ID / token submit<br>• JWT cookie & profile storage (`storeAuthSession`)<br>• 3-min auto-lock via `InactivityLogout.tsx` | • No gap on backend: `POST /auth/badge-login` is fully operational.<br>• *Note:* `/terminal` stub connects via PIN locally without invoking backend; should standardize on `/clinical/login` or wire `ClinicalTerminal.tsx` to `/auth/badge-login`. |
| **2** | **Clinical Station Dashboard**<br>Clinician bedside command center displaying active clinician profile, station clock, session status, and quick-action launcher. | Shared (Doctor & Nurse) | `/clinical/dashboard` ([page.tsx](file:///d:/Sem7-Project/Self-Healing-Microservice-Architecture/frontend/app/clinical/dashboard/page.tsx)) | Clinician profile, Staff ID, Roles (`identity-service`, client session) | `POST /auth/badge-login` (session source) | • Active clinician badge display<br>• Terminal session logout (`clearAuthSession`)<br>• Quick-action navigation cards | • Stat cards (Assigned Inpatients, Critical Vitals, Pending Labs) currently use static mock counters.<br>• *Conflict:* V1 does not implement doctor-patient assignment restrictions; "Assigned Inpatients" metric must reflect accessible patient count, not an assignment boundary. |
| **3** | **Patient Directory & Search**<br>List accessible patients and locate a patient by identifier or name to open their clinical episode. | Shared (Doctor & Nurse) | `/terminal/workspace/patients` (Missing, planned in `implementation_plan_overall`) | Patient master list: ID, name, birth date, gender, blood group (`patient-service`) | `GET /patients?page=0&size=10` | • Paginated retrieval of master patients from Patient Service | • `GET /patients` currently lacks keyword/name query parameters (`?search=`), requiring client-side filtering over fetched pages.<br>• *Conflict:* Plan proposed displaying bed/ward and admission status on patient cards. Clinical Service does not own beds/wards; patient search must display demographic data from `patient-service`. |
| **4** | **Patient Overview & Bedside Chart Summary**<br>Patient header banner (demographics) + active care episode overview (recent vitals, active problems, current orders, doctor-nurse flags). | Shared (Doctor & Nurse) | `/terminal/workspace/[patientId]` (Missing, planned in `implementation_plan_overall`) | • Patient demographics (`patient-service`)<br>• Encounters & chronological timeline entries (`clinical-service`) | • `GET /patients/{id}`<br>• `GET /clinical/v1/patients/{patientId}/encounters`<br>• `GET /clinical/v1/encounters/{encounterId}/entries?page=0&size=50`<br>• `GET /clinical/v1/encounters/{encounterId}/flags` | • View patient demographics from Patient Service<br>• View or create Clinical episode encounter (`POST /clinical/v1/patients/{patientId}/encounters`)<br>• Read chronological care timeline | • No single aggregate "overview" endpoint exists; frontend must orchestrate `GET /patients/{id}`, `GET /patients/{id}/encounters`, and `GET /encounters/{encounterId}/entries`.<br>• *Conflict:* Plan proposed mutable allergy and condition editing directly on overview. Any clinical condition must be recorded as an immutable `DIAGNOSIS` entry in Clinical. |
| **5** | **Initial Clinical Assessment & Consultation**<br>Doctor consultation intake: chief complaint, history of present illness, findings, diagnosis, differentials, and treatment plan. | Doctor | `/terminal/workspace/[patientId]/assessment` (Missing, planned in `implementation_plan_overall`) | Clinical encounter context, consultation details (`clinical-service`) | • `POST /clinical/v1/encounters/{encounterId}/consultation-workflow`<br>• `POST /clinical/v1/encounters/{encounterId}/entries` | • Doctor can record comprehensive consultation via multi-entry atomic workflow (`CONSULTATION`, `FINDINGS`, `DIAGNOSIS`, `DIFFERENTIAL`, `TREATMENT_PLAN`, `SOAP_NOTE`, `FOLLOW_UP`)<br>• Doctor attestation & server timestamping auto-applied | • *Conflict:* Plan proposed `PUT /api/patients/{id}/assessment` (mutable update in Patient Service). Approved architecture uses `POST /clinical/v1/encounters/{encounterId}/consultation-workflow` in `clinical-service` (immutable append-only). Nurses attempting this route receive `403 Forbidden`. |
| **6** | **Vitals Recording & Trending Charts**<br>Bedside capture of vital measurements (BP, Heart Rate, SpO2, Temp, Resp Rate) and time-series observation review. | Nurse (Recording) / Shared (Review) | `/terminal/workspace/[patientId]/vitals` (Missing, planned in `implementation_plan_overall`) | Vital measurements: measurement type, value, unit, observedAt (`clinical-service`) | • `POST /clinical/v1/encounters/{encounterId}/nursing-workflow`<br>• `POST /clinical/v1/encounters/{encounterId}/entries` (type `VITALS`)<br>• `GET /clinical/v1/encounters/{encounterId}/entries` | • Nurse records vitals via `VitalsWorkflowContentDto` or typed `VITALS` payload<br>• Automatic server attribution (`AuthorRole.NURSE`)<br>• Doctors and nurses read vitals history from encounter timeline | • *Conflict:* Plan proposed live telemetry WebSockets and threshold alerting rules. V1 stores structurally validated numeric vitals via REST; no WebSockets or automated alert triggers are in V1. |
| **7** | **Clinical Orders & Prescriptions**<br>Doctor prescribes medications and issues diagnostic requisitions (Lab, Imaging, Procedure); Nurse reviews orders and logs administration events. | Doctor (Prescribe/Order) / Nurse (Administer) | `/terminal/workspace/[patientId]/orders` (Missing, planned in `implementation_plan_overall`) | • Prescriptions & Items (`clinical-service`)<br>• Clinical Orders (`clinical-service`)<br>• Medication Administrations (`clinical-service`) | • `POST /clinical/v1/encounters/{encounterId}/entries` (type `PRESCRIPTION`, `LAB_ORDER`, `IMAGING_ORDER`, `PROCEDURE_ORDER`)<br>• `POST /clinical/v1/encounters/{encounterId}/nursing-workflow` (type `MEDICATION_ADMINISTRATION`)<br>• `GET /clinical/v1/encounters/{encounterId}/entries` | • Doctor prescribes medications with structured items (`medicationDisplay`, `doseValue`, `doseUnit`, `route`, `frequency`, `duration`)<br>• Doctor orders Lab/Imaging/Procedure with priority (`ROUTINE`, `URGENT`, `STAT`)<br>• Nurse records medication administration referencing prescription item ID | • *Conflict:* Plan proposed nurses managing orders and an order lifecycle (`Pending → Collected → Processing → Resulted`). In approved architecture, orders are immutable requests; fulfillment/scheduling is external and not mutated in Clinical. Nurses attempting to create prescriptions/orders receive `403 Forbidden`. |
| **8** | **Progress Notes & Doctor–Nurse Communication**<br>Clinical note documentation (SOAP notes, Nursing notes) and two-way clinical communication (Nurse raises `FLAG_FOR_DOCTOR`, Doctor reviews and records structured response). | Shared (Doctor: SOAP note, Flag Response; Nurse: Nursing Note, Flag For Doctor) | `/terminal/workspace/[patientId]/notes` (Missing, planned in `implementation_plan_overall`) | • Clinical notes & content (`clinical-service`)<br>• Flags & Doctor Responses (`clinical-service`) | • `POST /clinical/v1/encounters/{encounterId}/entries` (type `SOAP_NOTE`, `NURSING_NOTE`)<br>• `POST /clinical/v1/encounters/{encounterId}/nursing-workflow` (type `FLAG_FOR_DOCTOR`)<br>• `GET /clinical/v1/encounters/{encounterId}/flags`<br>• `GET /clinical/v1/encounters/{encounterId}/flags/{flagEntryId}`<br>• `POST /clinical/v1/encounters/{encounterId}/flags/{flagEntryId}/response`<br>• `GET /clinical/v1/encounters/{encounterId}/flags/{flagEntryId}/responses`<br>• `POST /clinical/v1/entries/{rootEntryId}/corrections` | • Nurse flags doctor with priority and message<br>• Doctor retrieves and reviews active flags<br>• Doctor records response referencing flag (`referencedFlagId`)<br>• Original author appends correction with linear lineage (`expectedHeadEntryId`) | • *Conflict:* Plan suggested a real-time chat/messaging panel. In approved architecture, communication uses attributable append-only clinical entries (`FLAG_FOR_DOCTOR` and doctor response entries). No WebSocket or unauthenticated chat exists. |
| **9** | **Clinical Discharge Summary**<br>Doctor documents clinical disposition, discharge diagnoses, discharge medications, and follow-up instructions upon completion of episode. | Doctor | `/terminal/workspace/[patientId]/discharge` (Missing, planned in `implementation_plan_overall`) | Discharge summary clinical content (`clinical-service`) | • `POST /clinical/v1/encounters/{encounterId}/entries` (type `DISCHARGE`)<br>• `GET /clinical/v1/encounters/{encounterId}/entries` | • Doctor records immutable `DISCHARGE` entry with instructions, disposition, and follow-up | • *Conflict:* Plan treated `/discharge` as closing hospital admissions, releasing beds, and triggering billing/insurance. In approved architecture, a `DISCHARGE` clinical entry is a doctor-authored care record only. It does not perform an operational hospital discharge or trigger billing. |

---

## 3. Genuine Integration and API Gaps

The following are the true gaps identified between frontend requirements and existing backend implementations:

1. **Patient Keyword Search:**
   - **Current State:** `patient-service` exposes `GET /patients?page=0&size=10`. It does not support a query parameter such as `?search=doe` or `?name=doe`.
   - **Frontend Mitigation:** The frontend can retrieve paginated patient lists and filter by name/ID client-side for V1, or a query parameter can be added to `patient-service` in a future sprint.
2. **Patient Bed/Ward Demographics:**
   - **Current State:** `patient-service` stores `firstName`, `lastName`, `birthDate`, `gender`, `bloodGroup`, and `email`. It does not store hospital bed or ward. Bed/ward data exists in the admin admissions table (`admissionsApi.ts`).
   - **Frontend Mitigation:** The Clinical UI should display patient master information (Name, ID, Age/DOB, Blood Group) and treat bed/ward as optional external reference metadata stored in `ClinicalEncounter.externalReferences`.
3. **Frontend API Client Layer (`clinicalApi.ts`):**
   - **Current State:** Frontend has `staffApi.ts`, `admissionsApi.ts`, and `clinicalAuth.ts`, but no typed client for Clinical Service endpoints (`/clinical/v1/**`) or Patient Service (`/patients/**`).
   - **Frontend Work:** Create `lib/api/clinicalApi.ts` and `lib/api/patientApi.ts` utilizing the standard `jwt_token` cookie and `API_BASE_URL` (`http://localhost:8080`).
4. **Aggregate Bedside Overview API:**
   - **Current State:** `clinical-service` does not have a composite "get patient bedside overview" endpoint.
   - **Frontend Mitigation:** The overview screen component will combine calls to `GET /patients/{id}`, `GET /clinical/v1/patients/{id}/encounters`, and `GET /clinical/v1/encounters/{encounterId}/entries`.

---

## 4. Distinction Between Capabilities, Frontend Work, and Future Backend Work

### A. Existing Backend Capabilities (Ready for Integration Today)
- ✅ Identity HMAC-SHA256 badge authentication (`POST /auth/badge-login`) returning verified claims.
- ✅ Patient Service read-only master data (`GET /patients/{id}`, `GET /patients`).
- ✅ Clinical encounter context creation and listing (`POST /clinical/v1/patients/{id}/encounters`, `GET /clinical/v1/patients/{id}/encounters`).
- ✅ Append-only typed entry creation for all 13 Doctor types and 7 Nurse types with server-derived attribution and timestamps.
- ✅ Linear correction lineage with optimistic concurrency (`POST /clinical/v1/entries/{rootEntryId}/corrections`).
- ✅ Multi-entry Doctor Consultation Workflow (`POST /clinical/v1/encounters/{encounterId}/consultation-workflow`).
- ✅ Multi-entry Nurse Workflow (`POST /clinical/v1/encounters/{encounterId}/nursing-workflow`).
- ✅ Doctor-Nurse Communication (`GET /flags`, `POST /flags/{id}/response`, `GET /flags/{id}/responses`).
- ✅ Service-level RBAC rejecting cross-role and non-clinical access with `403 Forbidden`.

### B. Frontend Work Required (Next Steps)
- 🔨 **API Client Modules:** Implement `lib/api/clinicalApi.ts` and `lib/api/patientApi.ts` with typed interfaces matching backend DTOs.
- 🔨 **Clinical Shell (`ClinicalShell.tsx`):** Replace stub workspace with a dark-teal point-of-care workspace shell featuring patient context header, role clearance badge, and navigation tabs.
- 🔨 **Patient Selection & Search Page:** Build patient directory view querying `GET /patients` and linking into the selected patient's workspace.
- 🔨 **Patient Overview Page:** Assemble patient demographic card + active encounter timeline.
- 🔨 **Clinical Entry Forms:**
  - Doctor Consultation & Assessment form.
  - Nurse Vitals entry form & historical chart.
  - Doctor Prescriptions & Orders form.
  - Nurse Medication Administration & Flag for Doctor form.
  - Doctor Flag Review & Response drawer.
  - SOAP / Progress Notes form with correction dialog.
  - Discharge Summary form.

### C. Future Backend Work (Explicitly Excluded from V1)
- 🔮 Doctor-patient assignment policy integration (care-team assignment owned by separate teammate).
- 🔮 Medical terminology / ICD-10 / SNOMED coding catalog service.
- 🔮 External Lab/Radiology order fulfillment and sample tracking system.
- 🔮 Operational hospital discharge, bed release, and billing triggers.
- 🔮 WebSockets / real-time telemetry streaming and notification push.

---

## 5. Recommended Implementation Order

To deliver an intuitive, verified, and modular bedside clinical interface, execute frontend integration in the following sequence:

```mermaid
graph TD
    Step1["1. API Client Layer (clinicalApi.ts & patientApi.ts)"] --> Step2["2. Patient Selection & Directory (/workspace/patients)"]
    Step2 --> Step3["3. Patient Overview & Encounter Lifecycle (/workspace/[id])"]
    Step3 --> Step4["4. Vitals Capture & Trends Chart (/workspace/[id]/vitals)"]
    Step3 --> Step5["5. Initial Assessment & Consultation (/workspace/[id]/assessment)"]
    Step4 & Step5 --> Step6["6. Orders, Prescriptions & Med Administration (/workspace/[id]/orders)"]
    Step6 --> Step7["7. Progress Notes & Correction Lineage (/workspace/[id]/notes)"]
    Step7 --> Step8["8. Doctor-Nurse Communication (/workspace/[id]/communication)"]
    Step8 --> Step9["9. Clinical Discharge Summary (/workspace/[id]/discharge)"]
```

1. **Step 1 — Foundation: Typed API Clients (`clinicalApi.ts` & `patientApi.ts`):**  
   Create the typed fetch client wrapping gateway endpoints, handling JWT injection and error translation.
2. **Step 2 — Patient Selection & Directory (`/terminal/workspace/patients`):**  
   Implement the patient list utilizing `GET /patients` so clinicians can choose an active inpatient.
3. **Step 3 — Patient Overview & Encounter Session (`/terminal/workspace/[patientId]`):**  
   Render patient demographics and establish or select an active `ClinicalEncounter`.
4. **Step 4 — Vitals Recording & Observation History (`/terminal/workspace/[patientId]/vitals`):**  
   Wire nurse vitals capture (`POST .../nursing-workflow`) and time-series history visualization.
5. **Step 5 — Clinical Assessment & Consultation (`/terminal/workspace/[patientId]/assessment`):**  
   Wire doctor consultation workflow (`POST .../consultation-workflow`) for initial intake and diagnosis.
6. **Step 6 — Orders, Prescriptions & Medication Administration (`/terminal/workspace/[patientId]/orders`):**  
   Wire doctor prescriptions and clinical orders, alongside nurse medication administration logging.
7. **Step 7 — Progress Notes & Corrections (`/terminal/workspace/[patientId]/notes`):**  
   Wire SOAP note authoring and the append-only correction modal (`POST .../corrections`).
8. **Step 8 — Doctor–Nurse Clinical Communication Drawer / Tab:**  
   Wire Nurse `FLAG_FOR_DOCTOR` creation, Doctor review of flagged entries, and Doctor responses.
9. **Step 9 — Clinical Discharge Summary (`/terminal/workspace/[patientId]/discharge`):**  
   Wire doctor clinical discharge summary creation (`DISCHARGE` entry).
