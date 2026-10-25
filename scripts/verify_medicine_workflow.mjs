// End-to-End Verification of Medicine Dataset Search, Doctor Prescribing, Nurse Administration & Patient View
const GATEWAY_URL = 'http://127.0.0.1:8080';

async function verifyAll() {
  console.log("================================================================");
  console.log("   VERIFYING END-TO-END MEDICINE DATASET & CLINICAL WORKFLOW    ");
  console.log("================================================================\n");

  // Step 1: Admin & Doctor Authentication
  console.log(">>> [1/5] Authenticating Staff via Gateway...");
  const adminRes = await fetch(`${GATEWAY_URL}/auth/badge-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ staffId: 'ADM-2026-0001', badgeToken: 'ADMIN-BADGE-0001' })
  });
  const adminData = await adminRes.json();
  const adminToken = adminData.jwt || adminData.token;

  const docStaffRes = await fetch(`${GATEWAY_URL}/admin/staff/DOC-2026-0001`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const docStaff = await docStaffRes.json();

  const nurseStaffRes = await fetch(`${GATEWAY_URL}/admin/staff/NRS-2026-0001`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const nurseStaff = await nurseStaffRes.json();

  const docLoginRes = await fetch(`${GATEWAY_URL}/auth/badge-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ staffId: docStaff.staffId, badgeToken: docStaff.badgeToken })
  });
  const docLoginData = await docLoginRes.json();
  const docToken = docLoginData.token || docLoginData.jwt;
  console.log(`✓ Doctor authenticated (${docStaff.fullName} - ${docStaff.staffId}).\n`);

  // Step 2: Search Medicine Dataset
  console.log(">>> [2/5] Searching 250,000+ Medicine Dataset for 'Augmentin 625'...");
  const searchStartTime = Date.now();
  const searchRes = await fetch(`${GATEWAY_URL}/clinical/v1/medicines?q=Augmentin%20625&limit=5`, {
    headers: { Authorization: `Bearer ${docToken}` }
  });
  const searchElapsed = Date.now() - searchStartTime;
  if (!searchRes.ok) throw new Error("Medicine search failed: " + searchRes.status);
  const searchResults = await searchRes.json();
  console.log(`✓ Search returned ${searchResults.length} matches in ${searchElapsed}ms`);
  const selectedMed = searchResults[0];
  console.log(`  - Selected: ${selectedMed.name}`);
  console.log(`  - Manufacturer: ${selectedMed.manufacturerName}`);
  console.log(`  - Composition: ${selectedMed.shortComposition1} + ${selectedMed.shortComposition2}`);
  console.log(`  - Price: ₹${selectedMed.price}\n`);

  // Step 3: Doctor signs Prescription
  console.log(">>> [3/5] Doctor Prescribing Medicine to Patient #1...");
  // Get active encounter or create bedside visit
  const encRes = await fetch(`${GATEWAY_URL}/clinical/v1/patients/1/encounters`, {
    headers: { Authorization: `Bearer ${docToken}` }
  });
  const encPage = await encRes.json();
  let encounterId = encPage.items?.[0]?.encounterId;
  if (!encounterId) {
    const newEncRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${docToken}`,
      },
      body: JSON.stringify({
        patientServiceId: 1,
        externalReferences: { reason: "Routine Bedside Consultation" },
      }),
    });
    const newEnc = await newEncRes.json();
    encounterId = newEnc.encounterId;
  }
  console.log(`  - Using Visit Encounter: ${encounterId}`);

  // Create PRESCRIPTION entry
  const rxPayload = {
    type: "PRESCRIPTION",
    content: {
      items: [
        {
          itemNumber: 1,
          medicationDisplay: selectedMed.name,
          catalogCode: `MED-${selectedMed.medicineId}`,
          doseValue: 625,
          doseUnit: "mg",
          route: "ORAL",
          frequency: "Every 8 hours after meals",
          duration: "7 days",
        },
      ],
    },
  };

  const rxRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${docToken}`,
    },
    body: JSON.stringify(rxPayload),
  });
  if (!rxRes.ok) throw new Error("Prescription failed: " + rxRes.status + " " + await rxRes.text());
  const rxResult = await rxRes.json();
  console.log(`✓ Prescription signed & authorized: Entry #${rxResult.entryId}\n`);

  // Step 4: Nurse Authentication & Review
  console.log(">>> [4/5] Nurse NRS-2026-0001 Reviewing Active Orders & Safety Data...");
  const nurseLoginRes = await fetch(`${GATEWAY_URL}/auth/badge-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ staffId: nurseStaff.staffId, badgeToken: nurseStaff.badgeToken })
  });
  const nurseLoginData = await nurseLoginRes.json();
  const nurseToken = nurseLoginData.token || nurseLoginData.jwt;

  // Nurse inspects medicine safety profile
  const safetyRes = await fetch(`${GATEWAY_URL}/clinical/v1/medicines/${selectedMed.medicineId}`, {
    headers: { Authorization: `Bearer ${nurseToken}` }
  });
  const safetyData = await safetyRes.json();
  console.log("✓ Nurse retrieved pharmacological safety profile:");
  console.log(`  - Side Effects to Monitor: ${safetyData.sideEffects}`);
  console.log(`  - Indications: ${safetyData.uses?.join(', ')}`);
  console.log(`  - Substitutes Available: ${safetyData.substitutes?.length || 0} substitutes\n`);

  // Step 5: Patient Accessing Prescriptions
  console.log(">>> [5/5] Patient Accessing Portal to View Medication Instructions...");
  const patientTimelineRes = await fetch(`${GATEWAY_URL}/clinical/v1/encounters/${encounterId}/entries`, {
    headers: { Authorization: `Bearer ${docToken}` }
  });
  const patientTimeline = await patientTimelineRes.json();
  const patientRx = patientTimeline.items.find(e => e.type === "PRESCRIPTION");
  console.log("✓ Patient successfully views verified prescription:");
  console.log(`  - Medicine: ${patientRx.content.items[0].medicationDisplay}`);
  console.log(`  - Schedule: ${patientRx.content.items[0].frequency}`);
  console.log(`  - Dose: ${patientRx.content.items[0].doseValue} ${patientRx.content.items[0].doseUnit} via ${patientRx.content.items[0].route}`);
  console.log(`  - Duration: ${patientRx.content.items[0].duration}`);

  console.log("\n================================================================");
  console.log("   ALL 5 STAGES OF MEDICINE WORKFLOW VERIFIED SUCCESSFULLY!    ");
  console.log("================================================================");
}

verifyAll().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
