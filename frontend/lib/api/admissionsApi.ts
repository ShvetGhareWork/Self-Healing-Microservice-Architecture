const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

function getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('token');
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
    }
    return headers;
}

export interface AdmissionPatient {
    id: string; // e.g. PT-2026-0814
    patientId?: string;
    fullName: string;
    dob: string;
    age: number;
    gender: string;
    contactNumber: string;
    address?: string;

    // Emergency Contact
    emergencyContactName: string;
    emergencyRelationship: string;
    emergencyContactPhone: string;

    // Clinical Triage
    vitalsBloodPressure?: string;
    vitalsHeartRate?: string;
    vitalsTemperature?: string;
    vitalsSpO2?: string;
    chiefComplaint: string;
    triageLevel: string; // ESI 1 to 5
    admittingDiagnosis: string;

    // Attending Physician
    attendingDoctor: string;
    doctorSpecialty: string;

    // Ward & Bed Allocation
    ward: string; // ICU, Emergency, General, Maternity, Pediatrics
    bedNo: string; // e.g. Bed #ICU-04, Bay #ER-08, Ward-Bed #GW-212, Suite #MAT-105
    admissionStatus: 'Admitted' | 'Pending' | 'Discharged' | 'Transferred';
    admissionDate: string;
    admissionTime: string;
    expectedDischargeDate: string;
    dischargeDetail: string; // e.g. "Est. 5 days", "Bed prep ongoing", "Summary logged"

    // Insurance & Clearance
    insuranceProvider: string;
    policyNumber?: string;
    authorizationCode?: string;
    clearanceStatus: string;
}

export interface CreateAdmissionPayload {
    fullName: string;
    dob: string;
    gender: string;
    bloodGroup?: string;
    contactNumber: string;
    address?: string;

    emergencyContactName: string;
    emergencyRelationship: string;
    emergencyContactPhone: string;

    vitalsBloodPressure?: string;
    vitalsHeartRate?: string;
    vitalsTemperature?: string;
    vitalsSpO2?: string;
    chiefComplaint: string;
    triageLevel: string;
    admittingDiagnosis: string;

    attendingDoctorId?: number | null;
    attendingDoctor: string;
    doctorSpecialty: string;

    ward: string;
    roomOrBay?: string;
    bedNo: string;
    expectedDischargeDate: string;

    insuranceProvider: string;
    policyNumber?: string;
    authorizationCode?: string;
    consentConfirmed: boolean;
}

export interface AttendingDoctorOption {
    id: number | string;
    name: string;
    specialty: string;
    department?: string;
    email?: string;
    photoUrl?: string;
    staffId?: string;
}

export async function getAttendingDoctors(): Promise<AttendingDoctorOption[]> {
    const doctorsMap = new Map<string, AttendingDoctorOption>();

    // 1. Fetch from /admin/staff?role=DOCTOR (identity-service staff directory)
    try {
        const response = await fetch(`${API_BASE_URL}/admin/staff?role=DOCTOR&size=100`, {
            method: 'GET',
            headers: getAuthHeaders(),
        });
        if (response.ok) {
            const data = await response.json();
            const list = Array.isArray(data) ? data : (data && Array.isArray(data.content) ? data.content : []);
            list.forEach((staff: any) => {
                const rawName = (staff.fullName || staff.name || '').trim();
                if (!rawName) return;
                const docName = rawName.toLowerCase().startsWith('dr.') ? rawName : `Dr. ${rawName}`;
                const key = (staff.email || docName).toLowerCase();
                doctorsMap.set(key, {
                    id: staff.id,
                    name: docName,
                    specialty: staff.designation || staff.department || 'General Medicine',
                    department: staff.department || 'General Medicine',
                    email: staff.email,
                    photoUrl: staff.photoUrl,
                    staffId: staff.staffId,
                });
            });
        }
    } catch (err) {
        console.warn("Could not fetch staff doctors from /admin/staff:", err);
    }

    // 2. Also fetch from /doctors (doctor-service)
    try {
        const response = await fetch(`${API_BASE_URL}/doctors`, {
            method: 'GET',
            headers: getAuthHeaders(),
        });
        if (response.ok) {
            const list = await response.json();
            if (Array.isArray(list)) {
                list.forEach((doc: any) => {
                    const rawName = (doc.name || '').trim();
                    if (!rawName) return;
                    const docName = rawName.toLowerCase().startsWith('dr.') ? rawName : `Dr. ${rawName}`;
                    const key = (doc.email || docName).toLowerCase();
                    if (!doctorsMap.has(key)) {
                        doctorsMap.set(key, {
                            id: doc.id,
                            name: docName,
                            specialty: doc.specialization || 'General Practice',
                            department: doc.specialization || 'General',
                            email: doc.email,
                        });
                    }
                });
            }
        }
    } catch (err) {
        console.warn("Could not fetch from /doctors:", err);
    }

    return Array.from(doctorsMap.values());
}

export interface AdmissionListParams {
    ward?: string;
    status?: string;
    attendingDoctor?: string;
    search?: string;
    page?: number;
    size?: number;
}

export async function createAdmission(payload: CreateAdmissionPayload): Promise<AdmissionPatient> {
    try {
        const response = await fetch(`${API_BASE_URL}/admin/patients`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                fullName: payload.fullName,
                email: undefined,
                contactNumber: payload.contactNumber,
                dateOfBirth: payload.dob || null,
                gender: payload.gender,
                bloodGroup: payload.bloodGroup || 'UNKNOWN',
                address: payload.address,
                emergencyContactName: payload.emergencyContactName,
                emergencyContactPhone: payload.emergencyContactPhone,
                admittingDiagnosis: payload.admittingDiagnosis || payload.chiefComplaint,
                triageLevel: payload.triageLevel,
                attendingDoctorId: payload.attendingDoctorId || null,
                departmentName: payload.ward,
                wardNumber: payload.ward,
                bedNumber: payload.bedNo,
                admissionStatus: 'ADMITTED',
                expectedDischargeDate: payload.expectedDischargeDate || null
            }),
        });

        const data = await response.json();
        if (response.ok) {
            const birthYear = data.dateOfBirth ? new Date(data.dateOfBirth).getFullYear() : (payload.dob ? new Date(payload.dob).getFullYear() : 1990);
            const age = new Date().getFullYear() - birthYear;
            const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

            return {
                id: data.patientId || `PT-2026-${data.id}`,
                fullName: data.fullName,
                dob: data.dateOfBirth || payload.dob,
                age: age > 0 ? age : 35,
                gender: data.gender || payload.gender || 'Female',
                contactNumber: data.contactNumber || payload.contactNumber,
                address: data.address || payload.address,

                emergencyContactName: data.emergencyContactName || payload.emergencyContactName,
                emergencyRelationship: payload.emergencyRelationship || 'Spouse',
                emergencyContactPhone: data.emergencyContactPhone || payload.emergencyContactPhone,

                vitalsBloodPressure: payload.vitalsBloodPressure || '120/80',
                vitalsHeartRate: payload.vitalsHeartRate || '75 bpm',
                vitalsTemperature: payload.vitalsTemperature || '98.6°F',
                vitalsSpO2: payload.vitalsSpO2 || '98%',
                chiefComplaint: payload.chiefComplaint || data.admittingDiagnosis,
                triageLevel: data.triageLevel || payload.triageLevel,
                admittingDiagnosis: data.admittingDiagnosis,

                attendingDoctor: data.attendingDoctorName || payload.attendingDoctor || 'Unassigned',
                doctorSpecialty: payload.doctorSpecialty || 'General',

                ward: data.wardNumber || payload.ward,
                bedNo: data.bedNumber || payload.bedNo,
                admissionStatus: 'Admitted',
                admissionDate: todayStr,
                admissionTime: timeStr,
                expectedDischargeDate: data.expectedDischargeDate || payload.expectedDischargeDate || todayStr,
                dischargeDetail: 'Est. stay',

                insuranceProvider: payload.insuranceProvider || 'BlueCross Health',
                policyNumber: payload.policyNumber,
                authorizationCode: payload.authorizationCode,
                clearanceStatus: 'Verified'
            };
        } else {
            throw new Error(data.error || data.message || 'Failed to create patient admission');
        }
    } catch (err: any) {
        console.warn("Backend API error, falling back to local object creation if disconnected:", err);
        throw err;
    }
}

export function mapPatientToAdmission(data: any): AdmissionPatient {
    const birthYear = data.dateOfBirth ? new Date(data.dateOfBirth).getFullYear() : 1990;
    const age = new Date().getFullYear() - birthYear;

    const createdDate = data.admissionDate || data.createdAt ? new Date(data.admissionDate || data.createdAt) : new Date();
    const dateStr = createdDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = createdDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    let expDischarge = 'TBD';
    if (data.expectedDischargeDate) {
        try {
            expDischarge = new Date(data.expectedDischargeDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch {
            expDischarge = String(data.expectedDischargeDate);
        }
    }

    let statusFormatted: 'Admitted' | 'Pending' | 'Discharged' | 'Transferred' = 'Admitted';
    const rawStatus = (data.admissionStatus || '').toUpperCase();
    if (rawStatus === 'PENDING') statusFormatted = 'Pending';
    else if (rawStatus === 'DISCHARGED') statusFormatted = 'Discharged';
    else if (rawStatus === 'TRANSFERRED') statusFormatted = 'Transferred';
    else statusFormatted = 'Admitted';

    return {
        id: data.patientId || `PT-2026-${data.id}`,
        fullName: data.fullName || 'Unknown Patient',
        dob: data.dateOfBirth || '',
        age: age > 0 ? age : 30,
        gender: data.gender || 'Female',
        contactNumber: data.contactNumber || '—',
        address: data.address || '',

        emergencyContactName: data.emergencyContactName || '—',
        emergencyRelationship: 'Emergency Contact',
        emergencyContactPhone: data.emergencyContactPhone || '—',

        chiefComplaint: data.admittingDiagnosis || 'General Admission',
        triageLevel: data.triageLevel || 'ESI Level 2 (Emergent)',
        admittingDiagnosis: data.admittingDiagnosis || 'General Assessment',

        attendingDoctor: data.attendingDoctorName || 'Unassigned',
        doctorSpecialty: data.departmentName || 'General Medicine',

        ward: data.wardNumber || data.departmentName || 'General',
        bedNo: data.bedNumber ? (data.bedNumber.toString().toLowerCase().includes('bed') ? data.bedNumber : `Bed #${data.bedNumber}`) : 'Unassigned',
        admissionStatus: statusFormatted,
        admissionDate: dateStr,
        admissionTime: timeStr,
        expectedDischargeDate: expDischarge,
        dischargeDetail: statusFormatted === 'Admitted' ? 'Active Inpatient' : (statusFormatted === 'Pending' ? 'Bed prep ongoing' : 'Discharged'),

        insuranceProvider: 'Standard Healthcare',
        clearanceStatus: 'Verified'
    };
}

export async function getAdmissionsList(params: AdmissionListParams = {}): Promise<{ admissions: AdmissionPatient[]; totalElements: number } | null> {
    try {
        const query = new URLSearchParams();
        if (params.status && params.status !== 'All Statuses') query.append('status', params.status.toUpperCase());
        if (params.search) query.append('search', params.search);
        if (params.page !== undefined) query.append('page', (params.page - 1).toString());
        if (params.size !== undefined) query.append('size', params.size.toString());
        else query.append('size', '50');

        const queryString = query.toString();
        const response = await fetch(`${API_BASE_URL}/admin/patients${queryString ? `?${queryString}` : ''}`, {
            method: 'GET',
            headers: getAuthHeaders(),
        });

        if (response.ok) {
            const data = await response.json();
            const rawList = Array.isArray(data) ? data : (data && Array.isArray(data.content) ? data.content : []);
            const admissions = rawList.map(mapPatientToAdmission);
            const totalElements = typeof data.totalElements === 'number' ? data.totalElements : admissions.length;
            return { admissions, totalElements };
        }
    } catch (err) {
        console.warn("Backend endpoint not connected, falling back to local admission list:", err);
    }
    return null;
}
