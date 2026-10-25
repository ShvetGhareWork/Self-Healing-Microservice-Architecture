package com.example.clinical.dto.request.consultation;

import jakarta.validation.Valid;

public record DoctorConsultationWorkflowRequest(
        @Valid ConsultationContentDto consultation,
        @Valid FindingsContentDto findings,
        @Valid DiagnosisContentDto diagnosis,
        @Valid DifferentialContentDto differential,
        @Valid TreatmentPlanContentDto treatmentPlan,
        @Valid SoapNoteContentDto soapNote,
        @Valid FollowUpContentDto followUp
) {
    public boolean isEmpty() {
        return consultation == null && findings == null && diagnosis == null
                && differential == null && treatmentPlan == null && soapNote == null && followUp == null;
    }
}
