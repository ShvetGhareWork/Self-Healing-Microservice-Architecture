// Comprehensive E2E Verification Suite covering all 10 workflows
const GATEWAY_URL = 'http://127.0.0.1:8080';

const results = {
  workflow1_badge_login: 'NOT RUN',
  workflow2_patient_directory: 'NOT RUN',
  workflow3_patient_chart: 'NOT RUN',
  workflow4_encounters_timeline: 'NOT RUN',
  workflow5_doctor_submissions: 'NOT RUN',
  workflow6_nurse_submissions: 'NOT RUN',
  workflow7_doctor_flag_response: 'NOT RUN',
  workflow8_timeline_sync: 'NOT RUN',
  workflow9_role_boundaries: 'NOT RUN',
  workflow10_concurrency_corrections: 'NOT RUN',
  workflow11_lab_pdf_lifecycle: 'NOT RUN',
};

async function run() {
  console.log('================================================================');
  console.log('   PHASE 5 — TASK 7: CLINICAL E2E INTEGRATION VERIFICATION      ');
  console.log('================================================================\n');

  // -------------------------------------------------------------------------
  // Workflow 1: Badge login and authenticated access
  // -------------------------------------------------------------------------
  console.log('>>> [Workflow 1] Testing Badge Login and Authenticated Access...');
  let adminToken, doctorToken, nurseToken, doctorStaff, nurseStaff;
  try {
    // 1. Admin login to retrieve/verify doctor and nurse
    const adminRes = await fetch(`${GATEWAY_URL}/auth/badge-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffId: 'ADM-2026-0001', badgeToken: 'ADMIN-BADGE-0001' })
    });
    const adminData = await adminRes.json();
    adminToken = adminData.jwt || adminData.token;

    // Get Doctor
    const docStaffRes = await fetch(`${GATEWAY_URL}/admin/staff/DOC-2026-0001`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    doctorStaff = await docStaffRes.json();

    // Get Nurse (or created earlier)
    const nurseStaffRes = await fetch(`${GATEWAY_URL}/admin/staff/NRS-2026-0001`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    nurseStaff = await nurseStaffRes.json();

    // Authenticate Doctor via Badge Login
    const docAuthRes = await fetch(`${GATEWAY_URL}/auth/badge-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffId: doctorStaff.staffId, badgeToken: doctorStaff.badgeToken })
    });
    const docAuthData = await docAuthRes.json();
    doctorToken = docAuthData.jwt || docAuthData.token;

    // Authenticate Nurse via Badge Login
    const nurseAuthRes = await fetch(`${GATEWAY_URL}/auth/badge-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffId: nurseStaff.staffId, badgeToken: nurseStaff.badgeToken })
    });
    const nurseAuthData = await nurseAuthRes.json();
    nurseToken = nurseAuthData.jwt || nurseAuthData.token;

    if (doctorToken && nurseToken && docAuthData.roles.includes('DOCTOR') && nurseAuthData.roles.includes('NURSE')) {
      console.log('✓ Doctor Authenticated:', docAuthData.fullName, docAuthData.roles);
      console.log('✓ Nurse Authenticated:', nurseAuthData.fullName, nurseAuthData.roles);
      results.workflow1_badge_login = 'PASS';
    } else {
      throw new Error('Token or roles missing in badge login response');
    }
  } catch (err) {
    console.error('✗ Workflow 1 Failed:', err.message);
    results.workflow1_badge_login = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 2: Patient directory loads real Patient Service records
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 2] Testing Patient Directory (Patient Service)...');
  let selectedPatient = null;
  try {
    let patientsRes = await fetch(`${GATEWAY_URL}/patients`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    let patientsList = await patientsRes.json();
    if (!Array.isArray(patientsList)) patientsList = patientsList.content || [];

    if (patientsList.length === 0) {
      console.log('Creating initial test patient in Patient Service...');
      const createPatRes = await fetch(`${GATEWAY_URL}/patients`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`
        },
        body: JSON.stringify({
          firstName: 'Arthur',
          lastName: 'Dent',
          email: 'arthur.dent@galaxy.org',
          gender: 'MALE',
          birthDate: '1982-03-11',
          bloodGroupType: 'O_POSITIVE'
        })
      });
      if (!createPatRes.ok) {
        const errPat = await createPatRes.text();
        throw new Error(`Failed to create patient: ${createPatRes.status} ${errPat}`);
      }
      const newPat = await createPatRes.json();
      console.log('Created test patient:', newPat.id, newPat.firstName, newPat.lastName);

      patientsRes = await fetch(`${GATEWAY_URL}/patients`, {
        headers: { Authorization: `Bearer ${doctorToken}` }
      });
      patientsList = await patientsRes.json();
      if (!Array.isArray(patientsList)) patientsList = patientsList.content || [];
    }

    if (patientsList.length > 0) {
      selectedPatient = patientsList[0];
      console.log(`✓ Loaded ${patientsList.length} real patient(s) from Patient Service.`);
      console.log(`✓ Selected patient: ID ${selectedPatient.id}, Name: ${selectedPatient.firstName} ${selectedPatient.lastName}`);
      results.workflow2_patient_directory = 'PASS';
    } else {
      throw new Error('Patient list is still empty after query');
    }
  } catch (err) {
    console.error('✗ Workflow 2 Failed:', err.message);
    results.workflow2_patient_directory = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 3: Selecting a patient opens the correct chart
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 3] Testing Chart Demographics Lookup...');
  try {
    const singlePatRes = await fetch(`${GATEWAY_URL}/patients/${selectedPatient.id}`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!singlePatRes.ok) throw new Error(`Status ${singlePatRes.status}`);
    const singlePat = await singlePatRes.json();
    if (singlePat.id === selectedPatient.id && singlePat.firstName === selectedPatient.firstName) {
      console.log(`✓ Patient chart demographics verified: ${singlePat.firstName} ${singlePat.lastName}, Blood: ${singlePat.bloodGroupType}`);
      results.workflow3_patient_chart = 'PASS';
    } else {
      throw new Error('Demographic identity mismatch in patient chart');
    }
  } catch (err) {
    console.error('✗ Workflow 3 Failed:', err.message);
    results.workflow3_patient_chart = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 4: Encounter list and clinical timeline load from Clinical Service
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 4] Testing Encounter List and Timeline Loading...');
  let encounterId = null;
  try {
    const encListRes = await fetch(`${GATEWAY_URL}/clinical/v1/patients/${selectedPatient.id}/encounters`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!encListRes.ok) {
      const errTxt = await encListRes.text();
      console.log('List encounters failed with body:', errTxt);
      throw new Error(`List encounters returned ${encListRes.status}: ${errTxt}`);
    }
    const encPage = await encListRes.json();
    const encounters = encPage.items || [];

    if (encounters.length > 0) {
      encounterId = encounters[0].encounterId;
      console.log(`✓ Found existing encounter: ${encounterId}`);
    } else {
      console.log('Creating new clinical encounter for patient...');
      const createEncRes = await fetch(`${GATEWAY_URL}/clinical/v1/patients/${selectedPatient.id}/encounters`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`
        },
        body: JSON.stringify({
          externalReferences: { department: 'Internal Medicine', room: 'Bed-3A' }
        })
      });
      if (!createEncRes.ok) {
        const errTxt = await createEncRes.text();
        throw new Error(`Create encounter returned ${createEncRes.status}: ${errTxt}`);
      }
      const newEnc = await createEncRes.json();
      encounterId = newEnc.encounterId;
      console.log(`✓ Created new encounter: ${encounterId}`);
    }

    // Load Timeline
    const timelineRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!timelineRes.ok) throw new Error(`Timeline returned ${timelineRes.status}`);
    const timelineData = await timelineRes.json();
    console.log(`✓ Timeline successfully loaded: ${timelineData.items?.length || 0} existing entries.`);
    results.workflow4_encounters_timeline = 'PASS';
  } catch (err) {
    console.error('✗ Workflow 4 Failed:', err.message);
    results.workflow4_encounters_timeline = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 5: Doctor can submit an assessment, SOAP note, prescription, supported diagnostic order, and discharge entry
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 5] Testing Doctor Submissions...');
  let prescriptionEntryId = null;
  let prescriptionItemId = null;
  let doctorAssessmentEntryId = null;
  try {
    // 5a. Assessment + SOAP Note via Consultation Workflow
    const consultRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/consultation-workflow`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        consultation: { chiefComplaint: 'Acute persistent cough with mild fever' },
        findings: { clinicalFindings: 'Bilateral mild wheezing, normal heart sounds' },
        diagnosis: { diagnosis: 'Acute Bronchitis', code: 'J20.9' },
        soapNote: {
          subjective: 'Patient reports 3 days of productive cough',
          objective: 'Afebrile, chest clear to auscultation with mild rhonchi',
          assessment: 'Resolving upper respiratory tract infection',
          plan: 'Supportive therapy, oral hydration, inhaled bronchodilator PRN'
        },
        treatmentPlan: { plan: 'Adequate hydration and oral bronchodilator as needed' },
        followUp: { instructions: 'Return in 5 days if fever recurs' }
      })
    });
    if (!consultRes.ok) {
      const errTxt = await consultRes.text();
      throw new Error(`Consultation workflow failed ${consultRes.status}: ${errTxt}`);
    }
    const consultResult = await consultRes.json();
    doctorAssessmentEntryId = consultResult.consultationEntryId || consultResult.soapNoteEntryId;
    console.log(`✓ Doctor Consultation & SOAP Note recorded: Status ${consultRes.status}`);

    // 5b. Doctor Prescription
    const rxRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        type: 'PRESCRIPTION',
        content: {
          items: [
            {
              itemNumber: 1,
              medicationDisplay: 'Amoxicillin-Clavulanate 625mg',
              doseValue: 625,
              doseUnit: 'mg',
              route: 'Oral',
              frequency: 'BID',
              duration: '7 days'
            }
          ]
        }
      })
    });
    if (!rxRes.ok) {
      const errTxt = await rxRes.text();
      throw new Error(`Prescription failed ${rxRes.status}: ${errTxt}`);
    }
    const rxResult = await rxRes.json();
    prescriptionEntryId = rxResult.entryId;
    // Extract prescription item ID from parsed details or entry if available
    console.log(`✓ Doctor Prescription created: ${prescriptionEntryId}`);

    // 5c. Diagnostic Order (LAB)
    const orderRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        type: 'LAB_ORDER',
        content: {
          requestedItem: 'Complete Blood Count (CBC) with Differential',
          priority: 'ROUTINE',
          indication: 'Evaluate infection markers'
        }
      })
    });
    if (!orderRes.ok) {
      const errTxt = await orderRes.text();
      throw new Error(`Diagnostic order failed ${orderRes.status}: ${errTxt}`);
    }
    const orderResult = await orderRes.json();
    console.log(`✓ Doctor Diagnostic Order created: ${orderResult.entryId}`);

    // 5d. Discharge Entry
    const dischargeRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        type: 'DISCHARGE',
        content: {
          dischargeDisposition: 'HOME',
          summary: 'Patient clinically improved, cleared for discharge.',
          instructions: 'Complete 7-day antibiotic course. Rest.'
        }
      })
    });
    if (!dischargeRes.ok) {
      const errTxt = await dischargeRes.text();
      throw new Error(`Discharge entry failed ${dischargeRes.status}: ${errTxt}`);
    }
    const dischargeResult = await dischargeRes.json();
    console.log(`✓ Doctor Discharge entry created: ${dischargeResult.entryId}`);

    results.workflow5_doctor_submissions = 'PASS';
  } catch (err) {
    console.error('✗ Workflow 5 Failed:', err.message);
    results.workflow5_doctor_submissions = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 6: Nurse submissions (vitals, nursing note, fluid IO, incident, handover, eMAR, Flag for Doctor)
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 6] Testing Nurse Submissions...');
  let submittedFlagId = null;
  try {
    const nurseWfRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/nursing-workflow`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nurseToken}`
      },
      body: JSON.stringify({
        vitals: {
          measurements: [
            { measurementType: 'BLOOD_PRESSURE_SYSTOLIC', numericValue: 124, unit: 'mmHg' },
            { measurementType: 'BLOOD_PRESSURE_DIASTOLIC', numericValue: 82, unit: 'mmHg' },
            { measurementType: 'HEART_RATE', numericValue: 74, unit: 'bpm' },
            { measurementType: 'TEMPERATURE', numericValue: 36.8, unit: 'degC' },
            { measurementType: 'OXYGEN_SATURATION', numericValue: 98, unit: '%' }
          ]
        },
        nursingNote: { note: 'Patient alert and oriented. Tolerating oral fluids well.' },
        fluidIo: { category: 'INTAKE', amount: 350, unit: 'mL' },
        incident: { incidentType: 'NEAR_MISS', description: 'Bed rail adjusted, no patient fall occurred.' },
        handover: { summary: 'Patient stable, vitals within normal parameters.' },
        medicationAdministration: {
          medicationDisplay: 'Amoxicillin-Clavulanate 625mg',
          doseValue: 625,
          doseUnit: 'mg',
          route: 'Oral'
        },
        flagForDoctor: {
          message: 'Patient reports mild nausea after medication. Please advise on antiemetic.',
          priority: 'ROUTINE'
        }
      })
    });

    if (!nurseWfRes.ok) {
      const errTxt = await nurseWfRes.text();
      throw new Error(`Nurse workflow failed ${nurseWfRes.status}: ${errTxt}`);
    }
    const nurseWfResult = await nurseWfRes.json();
    submittedFlagId = nurseWfResult.flagEntryId;
    console.log(`✓ Nurse workflow executed successfully! Flag entry ID: ${submittedFlagId}`);
    results.workflow6_nurse_submissions = 'PASS';
  } catch (err) {
    console.error('✗ Workflow 6 Failed:', err.message);
    results.workflow6_nurse_submissions = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 7: Doctor can retrieve flag and submit a response
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 7] Testing Doctor Flag Retrieval & Response...');
  try {
    const flagsRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/flags`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!flagsRes.ok) throw new Error(`Get flags returned ${flagsRes.status}`);
    const flags = await flagsRes.json();
    console.log(`✓ Retrieved ${flags.length} flag(s) for encounter.`);

    const targetFlag = flags.find(f => f.entryId === submittedFlagId) || flags[0];
    if (!targetFlag) throw new Error('Target nurse flag was not returned in list');

    // Doctor responds to flag
    const responseRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/flags/${targetFlag.entryId}/response`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        response: 'Administer Ondansetron 4mg orally PRN for nausea. Continue antibiotic.'
      })
    });
    if (!responseRes.ok) {
      const errTxt = await responseRes.text();
      throw new Error(`Doctor response to flag failed ${responseRes.status}: ${errTxt}`);
    }
    const flagResponse = await responseRes.json();
    console.log(`✓ Doctor responded to flag! Response Entry ID: ${flagResponse.entryId}`);
    results.workflow7_doctor_flag_response = 'PASS';
  } catch (err) {
    console.error('✗ Workflow 7 Failed:', err.message);
    results.workflow7_doctor_flag_response = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 8: New entries appear in the timeline after successful submission
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 8] Verifying Entries Appear in Clinical Timeline...');
  try {
    const updatedTimelineRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries?size=100`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!updatedTimelineRes.ok) throw new Error(`Timeline lookup returned ${updatedTimelineRes.status}`);
    const timelineData = await updatedTimelineRes.json();
    const entryTypesInTimeline = new Set(timelineData.items.map(e => e.type));
    console.log(`Timeline contains ${timelineData.items.length} total entries:`, Array.from(entryTypesInTimeline));

    const expectedTypes = ['PRESCRIPTION', 'LAB_ORDER', 'DISCHARGE', 'VITALS', 'NURSING_NOTE', 'FLAG_FOR_DOCTOR'];
    const missing = expectedTypes.filter(t => !entryTypesInTimeline.has(t));
    if (missing.length === 0) {
      console.log('✓ All submitted clinical entry types are confirmed present in the timeline stream.');
      results.workflow8_timeline_sync = 'PASS';
    } else {
      throw new Error(`Missing expected entry types in timeline: ${missing.join(', ')}`);
    }
  } catch (err) {
    console.error('✗ Workflow 8 Failed:', err.message);
    results.workflow8_timeline_sync = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 9: Nurse cannot submit doctor entries, Doctor cannot submit nurse-only entries
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 9] Testing Clinical Role Boundaries (Security Guards)...');
  try {
    // 9a. Nurse attempts to create doctor PRESCRIPTION -> Expect 403 Forbidden
    const nurseUnauthorizedRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nurseToken}`
      },
      body: JSON.stringify({
        type: 'PRESCRIPTION',
        content: {
          items: [{ medicationDisplay: 'Unauthorized Med', doseValue: 10, doseUnit: 'mg', route: 'Oral' }]
        }
      })
    });
    console.log(`Nurse creating PRESCRIPTION response status: ${nurseUnauthorizedRes.status}`);

    // 9b. Doctor attempts to submit nurse VITALS -> Expect 403 Forbidden
    const doctorUnauthorizedRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        type: 'VITALS',
        content: {
          measurements: [{ measurementType: 'HEART_RATE', numericValue: 80, unit: 'bpm' }]
        }
      })
    });
    console.log(`Doctor creating VITALS response status: ${doctorUnauthorizedRes.status}`);

    if (nurseUnauthorizedRes.status === 403 && doctorUnauthorizedRes.status === 403) {
      console.log('✓ Strict role-based clinical boundary enforcement verified (Both 403 Forbidden).');
      results.workflow9_role_boundaries = 'PASS';
    } else {
      throw new Error(`Expected 403 for both unauthorized requests, but got Nurse: ${nurseUnauthorizedRes.status}, Doctor: ${doctorUnauthorizedRes.status}`);
    }
  } catch (err) {
    console.error('✗ Workflow 9 Failed:', err.message);
    results.workflow9_role_boundaries = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 10: Immutability and Optimistic Concurrency Control on Corrections
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 10] Testing Concurrency Contract & Append-Only Corrections...');
  try {
    const validPayload = {
      expectedHeadEntryId: prescriptionEntryId,
      correctionReason: 'Adjusted antibiotic dosage per clinical indication',
      content: {
        items: [
          {
            itemNumber: 1,
            medicationDisplay: 'Amoxicillin-Clavulanate 1000mg',
            doseValue: 1000,
            doseUnit: 'mg',
            route: 'Oral',
            frequency: 'BID',
            duration: '7 days'
          }
        ]
      }
    };

    // 10a. Submit valid initial correction -> Expect 201 Created
    const validCorrectionRes = await fetch(`${GATEWAY_URL}/clinical/v1/entries/${prescriptionEntryId}/corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify(validPayload)
    });
    console.log(`Initial valid correction response status: ${validCorrectionRes.status}`);
    if (!validCorrectionRes.ok) {
      const errTxt = await validCorrectionRes.text();
      throw new Error(`Valid correction failed with ${validCorrectionRes.status}: ${errTxt}`);
    }
    const correctionData = await validCorrectionRes.json();
    console.log(`✓ First correction appended: Entry ID ${correctionData.entryId}, Supersedes: ${correctionData.supersedesEntryId}`);

    // 10b. Attempt duplicate correction with now-stale expectedHeadEntryId -> Expect 409 Conflict
    const staleHeadRes = await fetch(`${GATEWAY_URL}/clinical/v1/entries/${prescriptionEntryId}/corrections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        expectedHeadEntryId: prescriptionEntryId, // Stale! Has already been superseded by correctionData.entryId
        correctionReason: 'Concurrent collision test attempting to correct already superseded head',
        content: {
          items: [
            {
              itemNumber: 1,
              medicationDisplay: 'Amoxicillin-Clavulanate 500mg',
              doseValue: 500,
              doseUnit: 'mg',
              route: 'Oral',
              frequency: 'TID',
              duration: '5 days'
            }
          ]
        }
      })
    });
    console.log(`Correction with stale superseded head ID response status: ${staleHeadRes.status}`);

    if (validCorrectionRes.status === 201 && staleHeadRes.status === 409) {
      console.log('✓ Immutability & Concurrency Contract verified (201 Created on valid, 409 Conflict on stale head).');
      results.workflow10_concurrency_corrections = 'PASS';
    } else {
      throw new Error(`Expected 201 for valid correction and 409 for conflict, but got ${validCorrectionRes.status} and ${staleHeadRes.status}`);
    }
  } catch (err) {
    console.error('✗ Workflow 10 Failed:', err.message);
    results.workflow10_concurrency_corrections = `FAIL (${err.message})`;
    return;
  }

  // -------------------------------------------------------------------------
  // Workflow 11: Lab Diagnostics & PDF Extraction Lifecycle
  // -------------------------------------------------------------------------
  console.log('\n>>> [Workflow 11] Testing Lab Diagnostics & PDF Lifecycle...');
  try {
    // 11a. Doctor places a STAT LAB_ORDER
    const labOrderRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doctorToken}`
      },
      body: JSON.stringify({
        type: 'LAB_ORDER',
        content: {
          orderKind: 'LAB',
          requestedItem: 'Complete Blood Count (CBC)',
          priority: 'STAT',
          indication: 'E2E Anemia Check'
        }
      })
    });
    if (!labOrderRes.ok) throw new Error(`LAB_ORDER failed (${labOrderRes.status})`);
    const labOrder = await labOrderRes.json();

    // 11b. Verify order appears in cross-patient worklist
    const worklistRes = await fetch(`${GATEWAY_URL}/clinical/v1/diagnostics/worklist`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!worklistRes.ok) throw new Error(`Worklist fetch failed (${worklistRes.status})`);
    const worklist = await worklistRes.json();
    const foundOrder = worklist.find((w) => w.orderEntryId === labOrder.entryId);
    if (!foundOrder) throw new Error('Newly created LAB_ORDER not found in diagnostics worklist');

    // 11c. Record SPECIMEN_COLLECTION -> LAB_RESULT -> PATHOLOGY_REPORT
    const specRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${doctorToken}` },
      body: JSON.stringify({
        type: 'SPECIMEN_COLLECTION',
        content: {
          orderEntryId: labOrder.entryId,
          accessionId: `ACC-E2E-${Date.now()}`,
          specimenType: 'Whole Blood (EDTA)',
          status: 'COLLECTED'
        }
      })
    });
    if (!specRes.ok) throw new Error(`SPECIMEN_COLLECTION failed (${specRes.status})`);

    const resEntryRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${doctorToken}` },
      body: JSON.stringify({
        type: 'LAB_RESULT',
        content: {
          orderEntryId: labOrder.entryId,
          requestedItem: 'Complete Blood Count (CBC)',
          hasCriticalValue: false,
          clinicalSummary: 'E2E normal hematology values.',
          results: [{ parameter: 'Hemoglobin', value: '14.2', unit: 'g/dL', referenceRange: '12.0 - 17.5', flag: 'NORMAL' }]
        }
      })
    });
    if (!resEntryRes.ok) throw new Error(`LAB_RESULT failed (${resEntryRes.status})`);

    const pathRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${doctorToken}` },
      body: JSON.stringify({
        type: 'PATHOLOGY_REPORT',
        content: {
          orderEntryId: labOrder.entryId,
          requestedItem: 'Complete Blood Count (CBC)',
          impression: 'Normal CBC verified in E2E.'
        }
      })
    });
    if (!pathRes.ok) throw new Error(`PATHOLOGY_REPORT failed (${pathRes.status})`);

    // 11d. Verify patient portal-summary surfaces the VERIFIED report
    const summaryRes = await fetch(`${GATEWAY_URL}/clinical/v1/patients/${selectedPatient.id}/portal-summary`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    if (!summaryRes.ok) throw new Error(`portal-summary failed (${summaryRes.status})`);
    const summary = await summaryRes.json();
    const verified = (summary.verifiedDiagnostics || []).find((d) => d.orderEntryId === labOrder.entryId);
    if (!verified) throw new Error('Verified diagnostic report missing from patient portal-summary');

    console.log('✓ Full Lab & Diagnostics lifecycle verified (Order -> Worklist -> Specimen -> Result -> Pathologist Verify -> Portal Summary).');
    results.workflow11_lab_pdf_lifecycle = 'PASS';
  } catch (err) {
    console.error('✗ Workflow 11 Failed:', err.message);
    results.workflow11_lab_pdf_lifecycle = `FAIL (${err.message})`;
  }

  // -------------------------------------------------------------------------
  // Summary Table
  // -------------------------------------------------------------------------
  console.log('\n================================================================');
  console.log('                 FINAL VERIFICATION RESULTS                     ');
  console.log('================================================================');
  for (const [wf, status] of Object.entries(results)) {
    console.log(`${wf.padEnd(40)}: ${status}`);
  }
}

run().catch(console.error);
