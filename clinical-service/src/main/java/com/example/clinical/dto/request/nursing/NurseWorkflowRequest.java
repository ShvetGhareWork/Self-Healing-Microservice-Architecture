package com.example.clinical.dto.request.nursing;

import jakarta.validation.Valid;

public record NurseWorkflowRequest(
        @Valid VitalsWorkflowContentDto vitals,
        @Valid MedicationAdministrationWorkflowContentDto medicationAdministration,
        @Valid NursingNoteContentDto nursingNote,
        @Valid FluidIoContentDto fluidIo,
        @Valid IncidentContentDto incident,
        @Valid HandoverContentDto handover,
        @Valid FlagForDoctorContentDto flagForDoctor
) {
    public boolean isEmpty() {
        return vitals == null && medicationAdministration == null && nursingNote == null
                && fluidIo == null && incident == null && handover == null && flagForDoctor == null;
    }
}
