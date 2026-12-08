# Patient Mobile API Map

> **Discovery date:** 2026-11-02 (Updated with decisions)  
> **Gateway base:** `http://<LAPTOP_IP>:8080`  
> All paths below are **gateway paths** (the full URL the mobile app calls).

---

## 1. Login Endpoint

### `POST /auth/login`

**Request body:**
```json
{
  "username": "string",  // accepts username, email, or staffId
  "password": "string"
}
```

**Success response (200):**
```json
{
  "jwt":      "eyJ...",          // access token — field name is "jwt", NOT "token" or "accessToken"
  "id":       1,                  // identity-service User.id
  "fullName": "Jane Smith",
  "email":    "jane@example.com",
  "username": "jane@example.com",
  "staffId":  "",                 // empty string for patients
  "roles":    ["PATIENT"],
  "mfaRequired": false,
  "tempToken": null
}
```

**MFA-enabled user response (200, TOTP not in scope for v1):**
```json
{ "mfaRequired": true, "tempToken": "eyJ..." }
```

**Token details:**
| Property | Value |
|---|---|
| Token field | `jwt` |
| Algorithm | HMAC-SHA (jjwt library, HS256/HS512) |
| Lifetime (patient/non-admin) | **24 hours** |
| Lifetime (admin) | 4 hours |
| Refresh token | ❌ **None** — single-token system |
| JWT claims | `sub` (username), `userId` (string), `roles` (list), `fullName`, `email`, `staffId` |

**Error responses:**
- `401` — bad credentials
- `423` — account locked after 5 failed attempts (locked for 30 min)

**Usage in app:** Store `jwt` in `expo-secure-store`. Pass as `Authorization: Bearer <jwt>` on every protected request. On 401, clear the stored token and redirect to Login.

---

## 2. Patient Role / User-to-Patient Record Link

### Patient Record Resolution
- The identity service user has an `id` (numeric `Long`), which is embedded in the JWT as the string claim `userId`.
- The `patient-service` stores patient records with a `userId` column linking to the user account.
- **Implemented Endpoint:** `GET /patients/me` extracts the authenticated caller's `userId` directly from the validated JWT token, ensuring a patient can only retrieve their own record.

---

## 3. Patient Self-Detail Endpoints

### `GET /patients/me` — patient-service (Implemented)
```
GET /patients/me
Authorization: Bearer <jwt>
```
**Response (200):**
```json
{
  "id":         42,
  "firstName":  "Jane",
  "lastName":   "Smith",
  "name":       "Jane Smith",
  "email":      "jane@example.com",
  "gender":     "FEMALE",
  "birthDate":  "1990-05-14",
  "bloodGroup": "O_POSITIVE",
  "userId":     7
}
```

### `GET /patients/{id}` — patient-service
```
GET /patients/42
Authorization: Bearer <jwt>
```
Returns patient profile by numeric ID.

---

## 4. Department, Doctor, and Appointment Lookup

### `GET /departments` — department-service
```
GET /departments
Authorization: Bearer <jwt>
```
**Response:** Array of:
```json
{
  "id":          1,
  "name":        "Cardiology",
  "headDoctorId": 3,
  "doctorIds":   [3, 7, 12]
}
```

---

### `GET /doctors` — doctor-service
```
GET /doctors
Authorization: Bearer <jwt>
```
**Response:** Array of:
```json
{
  "id":             3,
  "userId":         15,
  "name":           "Dr. Patel",
  "specialization": "Cardiologist",
  "email":          "patel@medicore.org"
}
```
*Note for Doctor selection:* The mobile app client-filters doctors by department using the department's `doctorIds` list.

---

## 5. Appointment Endpoints

### Create appointment — `POST /appointments`
```
POST /appointments
Authorization: Bearer <jwt>
Content-Type: application/json

{
  "doctorId":       3,
  "patientId":      42,
  "appointmentTime": "2026-11-15T10:30:00",
  "reason":         "Annual checkup"
}
```
**Notes:**
- `patientId` = patient-service `patient.id` (retrieved from `GET /patients/me`)
- `appointmentTime` = ISO 8601 string (`YYYY-MM-DDTHH:mm:ss`)
- No slot availability system — bookings are free-form time slots.

**Response (201):**
```json
{
  "id":              101,
  "appointmentTime": "2026-11-15T10:30:00",
  "reason":          "Annual checkup",
  "patientId":       42,
  "doctorId":        3,
  "patient": {
    "id": 42, "firstName": "Jane", "lastName": "Smith",
    "name": "Jane Smith", "email": "jane@example.com",
    "gender": "FEMALE", "birthDate": "1990-05-14",
    "bloodGroup": "O_POSITIVE", "userId": 7
  },
  "doctor": {
    "id": 3, "userId": 15, "name": "Dr. Patel",
    "specialization": "Cardiologist", "email": "patel@medicore.org"
  }
}
```

---

### List patient appointments — `GET /appointments/patient/{patientId}`
```
GET /appointments/patient/42
Authorization: Bearer <jwt>
```
**Response:** Array of appointment objects (same shape as create response).

---

## 6. Gateway Fallback (Resilience4j)

When a downstream microservice is stopped or circuit breaker triggers:
**Status: `503 Service Unavailable`**
```json
{
  "timestamp":         "2026-11-02T15:30:00.123",
  "status":            503,
  "error":             "Service Degraded",
  "message":           "Target microservice is temporarily experiencing high latency or downtime. Circuit breaker active. Please retry shortly.",
  "retryAfterSeconds": 5
}
```

---

## 7. Known Gaps & Future Architecture Notes

1. **G-2 (Known Gap):** `patient-service`, `appointment-service`, `doctor-service`, and `department-service` do not currently perform role-based ownership checks on paths such as `/patients/{id}` or `/appointments/patient/{id}`. Direct API calls by an authenticated user with modified IDs can access other patient records.
   - *Design for Version 1:* Kept as a documented known gap to avoid destabilizing fault-injection testing. The mobile app exclusively uses `GET /patients/me` and the patient's authenticated ID.
   - *Smallest Later Fix (Proposed for Future):* A single Spring Cloud Gateway GlobalFilter or route filter in `api-gateway` that inspects incoming JWT claims for `ROLE_PATIENT`. For requests matching `/patients/{id}` or `/appointments/patient/{id}`, it compares `{id}` against the caller's bound patient ID and returns HTTP 403 Forbidden on mismatches.
2. **G-3 (Appointment Idempotency):** No idempotency key is accepted by the backend. The mobile app mitigates this by disabling the confirm button immediately on submit and displaying an ambiguous-result warning on network timeouts or 5xx errors.
3. **G-5 (Cancellation):** No cancel endpoint exists in appointment-service; status is derived client-side as "Upcoming" or "Past" based on local time.
4. **G-6 (Token Refresh):** No refresh token is supported; tokens have a 24-hour expiration. Expired tokens transition cleanly to the Login screen.
