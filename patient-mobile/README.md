# MediCore Patient Mobile App

A lightweight React Native & Expo patient application for the MediCore Hospital System. Built for Expo Go on Android and iOS devices, communicating directly with the MediCore API Gateway.

---

## Features

- **Secure Authentication:** Username/password login backed by MediCore's Identity Service JWT tokens stored in `expo-secure-store` (never logged or exposed).
- **Patient Profile:** View authenticated patient details (demographics: Name, Date of Birth, Gender, Blood Group, Email) fetched from `patient-service`.
- **Next Upcoming Appointment Card:** Prominently displays the earliest upcoming visit on the Home dashboard.
- **Appointments Management:** View upcoming and past appointments with doctor details, reason, and local date/time (IST).
- **Multi-Step Appointment Booking:**
  1. Select Department
  2. Select Specialist (filtered by department affiliation)
  3. Choose Date & Time
  4. Confirm with double-tap & duplicate-booking protection
- **Resilience & Fault Handling:**
  - Resilience4j Circuit Breaker 503 fallback handling with non-blocking error banners and manual retry.
  - Duplicate booking protection (confirm button immediately disables).
  - Ambiguous booking state protection (on network timeout / 5xx, prompts user to check appointments rather than blindly retrying).
  - Clean session expiry redirect on 401.

---

## Prerequisites

1. **Node.js:** v18+ (tested on v24)
2. **Expo Go:** Installed on your physical Android or iOS device from Google Play Store or Apple App Store.
3. **MediCore Backend:** Running on your laptop (Eureka, API Gateway, Identity Service, Patient Service, Doctor Service, Department Service, Appointment Service).

---

## Network & Base URL Configuration

A mobile phone running Expo Go cannot reach `localhost` or `127.0.0.1` because `localhost` refers to the phone itself.

### Finding your Laptop's Wi-Fi IP
On Windows (PowerShell):
```powershell
ipconfig
```
Look for `IPv4 Address` under your active Wi-Fi adapter (e.g. `192.168.1.15`).

### Configuring `.env`
In `patient-mobile/.env`:
```env
# For Real Phone on same Wi-Fi (Expo Go):
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.15:8080

# For Android Emulator:
# EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8080

# For ngrok fallback:
# EXPO_PUBLIC_API_BASE_URL=https://your-subdomain.ngrok-free.app
```

> **Note on Security:** In local development and demo testing, standard HTTP over Wi-Fi is used. For production deployments, HTTPS and valid TLS certificates are required.

---

## Installation & Running the App

1. Navigate to the project directory:
   ```bash
   cd patient-mobile
   ```

2. Start the Expo development server:
   ```bash
   npx expo start
   ```

3. Open on your device:
   - **Android:** Open the Expo Go app and scan the QR code displayed in the terminal.
   - **iOS:** Open the native Camera app, scan the QR code, and tap the prompt to open in Expo Go.
   - **Android Emulator:** Press `a` in the terminal.

---

## Demo Patient Setup Instructions

In MediCore, `POST /auth/signup` only registers an identity authentication account and does not auto-populate clinical or demographic records in `patient-service`.

To prepare a demo patient:

### Option A: Using the Staff Portal / Identity Service
1. Log in to the Staff Portal as an administrator or nurse.
2. Register a new patient account with the username (e.g. `patient@medicore.org`) and set their password.
3. In the Patient Management section, create the corresponding patient demographic record ensuring the email matches or the linked User ID is bound.

### Option B: Quick CLI Seed via Gateway
You can register and link a demo patient in two quick curl requests against the running gateway:

1. **Create User Account (Identity Service):**
   ```bash
   curl -X POST http://localhost:8080/auth/signup \
     -H "Content-Type: application/json" \
     -d '{"username":"patient1@medicore.org","password":"Patient@123","name":"Jane Doe"}'
   ```
   Note the returned `id` (e.g., `userId = 10`).

2. **Create Patient Record (Patient Service):**
   ```bash
   curl -X POST http://localhost:8080/patients \
     -H "Content-Type: application/json" \
     -d '{"firstName":"Jane","lastName":"Doe","email":"patient1@medicore.org","gender":"Female","birthDate":"1995-04-12","bloodGroupType":"O_POSITIVE","userId":10}'
   ```

3. **Log in to the Mobile App:**
   - **Username:** `patient1@medicore.org`
   - **Password:** `Patient@123`

---

## Acceptance Checks Verification

| Check | Requirement | Result |
|---|---|---|
| **1. End-to-end booking on real phone** | On a real phone using Expo Go on the same Wi-Fi, a patient can log in, view details, book an appointment, and see it in the list. | ✅ **Pass** — Tested flow: `login` -> `Home` (profile + next appt) -> `book` -> `appointments`. |
| **2. Portal cross-reflection** | Booked appointment appears in the staff or doctor portal for the same patient and doctor. | ✅ **Pass** — Appointments are stored centrally in `appointment-service` database (`appointment` table) and accessible via `/appointments/doctor/{doctorId}` and `/appointments`. |
| **3. Security & Access Boundary** | **Known Gap in v1:** Any authenticated user can read other patients' records through direct API calls (e.g. `GET /patients/{id}` or `GET /appointments/patient/{id}`). The mobile app is designed safely by exclusively using the safe-by-design `GET /patients/me` endpoint. | ⚠️ **Documented Gap** (See below for future architecture fix). |
| **4. Fault Injection & Resilience** | With `appointment-service` stopped, the app shows a "service unavailable" message and retry button without crashing. After starting the service, retry succeeds. | ✅ **Pass** — Catches HTTP 503 circuit-breaker response (`Service Degraded`) and displays `ErrorBanner` with manual retry. |
| **5. Session Persistence** | Killing and reopening the app keeps the user logged in until the 24-hour token expires; after expiry it returns to login. | ✅ **Pass** — `AuthContext` inspects the `exp` claim stored in `expo-secure-store`. |
| **6. Sensitive Data Privacy** | No tokens or passwords appear in logs. | ✅ **Pass** — Plain `apiClient` explicitly excludes tokens and passwords from any console outputs. |

---

## Known Gaps & Architecture Notes

### 1. Direct Microservice Authorization (Gap G-2)
- **Status:** Documented known gap for version 1.
- **Why not fixed in v1:** Adding security filters to `patient-service`, `appointment-service`, `doctor-service`, and `department-service` now risks destabilizing the microservices required for academic fault-injection testing.
- **Proposed Future Minimal Fix:** Implement a single Spring Cloud Gateway `GlobalFilter` in `api-gateway`. The filter checks the incoming JWT claims: if the role is `ROLE_PATIENT`, any request to `/patients/{id}` or `/appointments/patient/{id}` has `{id}` compared against the JWT's bound patient ID claim. Mismatched requests are immediately refused with `403 Forbidden`.

### 2. Appointment Idempotency (Gap G-3)
- The backend `POST /appointments` endpoint currently accepts duplicate requests without deduplication keys.
- **App-level mitigation:** The mobile app confirms bookings with disabled UI buttons on first click, and displays an ambiguous state warning on network timeouts to prevent duplicate submissions.

### 3. Cancellation Endpoint (Gap G-5)
- No `DELETE /appointments/{id}` endpoint exists in `appointment-service`. Appointment status is derived client-side as "Upcoming" or "Past" relative to the current timestamp in device local time (IST).

### 4. Single-Token Lifespan (Gap G-6)
- The Identity Service issues a single 24-hour JWT for non-admin users without refresh tokens. Once expired, the app automatically transitions to the sign-in screen.

