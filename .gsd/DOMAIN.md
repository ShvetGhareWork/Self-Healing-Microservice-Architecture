# Clinical Domain Contract

> Sprint 1 design artifact. Approved V1 contract; no application classes or schema are created here.

## Ownership Boundaries

| Data category | Owner | Clinical V1 relationship |
|---|---|---|
| Identity/master data | Identity Service owns users, roles, staff credentials, and JWTs. Patient Service owns patient demographics/master records. Doctor Service owns doctor-directory entries. | Clinical stores scalar identity/patient references and derives actor data from a verified JWT. It does not copy authoritative demographics or maintain user/doctor master records. |
| Clinical data | Clinical Service | Owns clinical encounters, typed entries, their immutable content, authorship, attestation, timestamps, and correction lineage in `heal_clinical`. |
| Operational data | Existing appointment/admission and other operational owners | Clinical does not own hospital admissions, beds, wards, or operational state. It may retain opaque external appointment/admission references when relevant. |

No service directly reads or writes another service's database. Patient lookups use the Patient Service API. The Doctor Service is optional directory enrichment, never an authorization source.

## Aggregate and Relationships

```mermaid
erDiagram
    PATIENT_REFERENCE ||--o{ CLINICAL_ENCOUNTER : groups
    CLINICAL_ENCOUNTER ||--o{ CLINICAL_ENTRY : contains
    CLINICAL_ENTRY ||--o| ENTRY_CONTENT : has
    CLINICAL_ENTRY ||--o| PRESCRIPTION : specializes
    PRESCRIPTION ||--|{ PRESCRIPTION_ITEM : contains
    CLINICAL_ENTRY ||--o| CLINICAL_ORDER : specializes
    CLINICAL_ENTRY ||--o{ VITAL_MEASUREMENT : specializes
    CLINICAL_ENTRY ||--o| MEDICATION_ADMINISTRATION : specializes
    CLINICAL_ENTRY ||--o{ CLINICAL_ENTRY : correction_lineage
```

`PatientReference` is an external key, not a Clinical-owned patient aggregate. `ClinicalEncounter` is the Clinical aggregate root and binds entries to one patient and care episode. Each committed `ClinicalEntry` is an immutable event/record. A typed payload or subtype is committed atomically with its entry header. A correction is another entry in the same encounter and type family, linked to both the original root and the immediately superseded version.

## Concepts

### Patient Reference

- `patientServiceId`: numeric `Long` identifier owned by Patient Service.
- No name, email, DOB, gender, blood group, or other demographic is authoritative in Clinical.
- The service validates existence through Patient Service before creating an encounter. If that service cannot establish existence, creation fails without a clinical write.
- V1 doctors and nurses may access records for all patients. No assignment, care-team, department, or ward check is performed.

### Encounter

- `encounterId`: Clinical-generated UUID.
- `patientServiceId`: external Patient Service identifier.
- `createdAt`, `createdByUserId`, and `createdByStaffId`: server-derived creation attribution.
- Optional opaque external references (for example appointment or admission identifiers) do not transfer ownership or imply an assignment check.
- Represents a Clinical care episode only. It is not a hospital admission, bed, ward, appointment, or operational lifecycle record. V1 has no encounter update/delete or operational close endpoint; a discharge is a clinical entry.
- A patient may have multiple encounters. Clinical does not merge them based on an external operational identifier.

### Clinical Entry

Common immutable envelope:

| Field | Meaning |
|---|---|
| `entryId` | Clinical-generated UUID. |
| `encounterId` | Owning Clinical encounter. |
| `entryType` | One exact V1 type from the role matrix below. |
| `authorUserId` | Identity Service `userId` claim, after JWT signature verification. |
| `authorStaffId` | Identity Service `staffId` claim, after JWT signature verification. |
| `authorRole` | The DOCTOR or NURSE role authorized for this entry type. |
| `recordedAt` | Server time at successful commit. |
| `attestedAt` | For doctor entries, server time of authenticated Save & Sign attestation; not a PKI signature. Null for nurse entries. |
| `content` | Validated entry-type payload or specialized typed child data. |
| `correctionRootEntryId` | Original entry ID for a correction; null for an original. |
| `supersedesEntryId` | Immediately previous version in the correction chain; null for an original. |
| `correctionReason` | Required for a correction; null for an original. |

An entry cannot be updated or deleted after commit. Doctor Save & Sign is authenticated clinical attestation. Nurse entries are authenticated and attributed at commit and are immutable immediately. V1 does not persist drafts; only a locally held unsaved form can be edited.

### Doctor Clinical Entry Types

DOCTOR may create and read all of these for any patient in V1:

- `CONSULTATION`
- `FINDINGS`
- `DIAGNOSIS`
- `DIFFERENTIAL`
- `TREATMENT_PLAN`
- `SOAP_NOTE`
- `PRESCRIPTION`
- `LAB_ORDER`
- `IMAGING_ORDER`
- `PROCEDURE_ORDER`
- `REFERRAL`
- `FOLLOW_UP`
- `DISCHARGE`

A doctor correction targets a doctor-authored entry in a doctor entry category, and V1 requires the correcting doctor's verified `userId` to match the original author. The correction keeps the original author and content intact and records the correcting actor separately.

### Nurse Clinical Entry Types

NURSE may create and read all of these for any patient in V1:

- `VITALS`
- `MEDICATION_ADMINISTRATION`
- `NURSING_NOTE`
- `FLUID_IO`
- `INCIDENT`
- `HANDOVER`
- `FLAG_FOR_DOCTOR`

A nurse correction targets an entry whose original author role and entry category are nursing, and V1 requires the correcting nurse's verified `userId` to match the original author. A nurse cannot correct another nurse's entry, doctor-authored entries, or create diagnoses/differentials, prescriptions, or doctor orders. All roles other than DOCTOR and NURSE are denied Clinical record operations by default.

### Correction and Supersession

- Correction is a new immutable ClinicalEntry, not an update to the target.
- It must preserve the original root reference, identify the immediately superseded entry, include a non-empty reason, and carry a new author and timestamp.
- First correction: `correctionRootEntryId` and `supersedesEntryId` both reference the original entry.
- Later correction: `correctionRootEntryId` still references the original; `supersedesEntryId` references the latest version being corrected.
- A correction retains the original `entryType` and must carry content valid for that type. Role authorization follows the original entry family; nurse corrections never target doctor content and doctor corrections never target nursing content.
- V1 requires the correcting actor and original author to have the same Identity `userId`, in addition to matching role/category.
- V1 correction chains are linear. A stale expected predecessor is rejected rather than creating a branch.
- Timeline reads include the original and every correction, with their lineage references. No “latest-only” response may hide original content.

### Flag for Doctor

`FLAG_FOR_DOCTOR` is a new nurse-authored entry with its own identity, time, and content (for example, concern and optional related entry ID). It is not an order command and has no mutable order status. It cannot create, acknowledge, cancel, or modify a doctor order. A doctor's response is a separate doctor entry.

### Prescription

A `PRESCRIPTION` is a doctor-authored ClinicalEntry with one or more medication items. Items carry the prescribed medication display value and structured dose, unit, route, frequency, and duration values as captured at signing. V1 does not require a medication catalog or terminology service. Prescriptions are immutable; changes require a correction entry.

### Clinical Order

A `LAB_ORDER`, `IMAGING_ORDER`, or `PROCEDURE_ORDER` is a doctor-authored ClinicalEntry with typed request details, optional priority, indication, and optional display/catalog identifiers. V1 records the requested order only; result fulfillment, scheduling, collection, processing, and operational status are owned elsewhere and are not mutated by Clinical.

### Vitals

A `VITALS` entry is nurse-authored and contains one or more measurements. Each measurement records a measurement kind, value, unit, and observation time. Values/units are validated structurally; V1 does not introduce clinical threshold or anomaly rules.

### Medication Administration

A `MEDICATION_ADMINISTRATION` entry records a nurse-authenticated administration event: administered medication, dose/unit, route, and administration time, with an optional reference to the originating Clinical prescription item. It records what was administered; it does not issue or alter a prescription.

## Authorization Boundary

Clinical verifies Identity JWT signature and expiry itself and obtains actor, role, staff ID, and user ID only from verified claims. V1 authorizes by role and entry type and allows DOCTOR/NURSE access to all patients. A separate teammate owns future assignment authorization. The future policy integration accepts `(actor, patientServiceId, encounterId, operation)`; it is not called in V1 and requires no assignment fields in the Clinical record model.