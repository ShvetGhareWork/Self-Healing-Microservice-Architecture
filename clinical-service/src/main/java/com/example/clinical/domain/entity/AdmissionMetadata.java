package com.example.clinical.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admission_metadata")
public class AdmissionMetadata {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "admission_id", nullable = false)
    private UUID admissionId;

    @Column(name = "encounter_id", nullable = false, unique = true)
    private UUID encounterId;

    @Column(name = "admission_number", nullable = false, unique = true, length = 40)
    private String admissionNumber;

    @Column(name = "hospital_id", length = 32)
    private String hospitalId = "HOSP-MAIN";

    @Column(name = "branch_id", length = 32)
    private String branchId = "BR-01";

    @Column(name = "admission_date_time", nullable = false)
    private Instant admissionDateTime = Instant.now();

    @Column(name = "admission_type", nullable = false, length = 32)
    private String admissionType = "ELECTIVE";

    @Column(name = "admission_category", nullable = false, length = 32)
    private String admissionCategory = "MEDICAL";

    @Column(name = "admission_source", length = 32)
    private String admissionSource;

    @Column(name = "referring_hospital", columnDefinition = "text")
    private String referringHospital;

    @Column(name = "referring_doctor", columnDefinition = "text")
    private String referringDoctor;

    @Column(name = "attending_doctor_staff_id", length = 64)
    private String attendingDoctorStaffId;

    @Column(name = "consulting_doctor_staff_id", length = 64)
    private String consultingDoctorStaffId;

    @Column(name = "department", length = 128)
    private String department;

    @Column(name = "speciality", length = 128)
    private String speciality;

    @Column(name = "nursing_station", length = 64)
    private String nursingStation;

    @Column(name = "ward", length = 64)
    private String ward;

    @Column(name = "room_number", length = 32)
    private String roomNumber;

    @Column(name = "bed_number", length = 32)
    private String bedNumber;

    @Column(name = "bed_category", length = 32)
    private String bedCategory;

    @Column(name = "bed_occupancy_status", length = 32)
    private String bedOccupancyStatus = "OCCUPIED";

    @Column(name = "expected_los_days")
    private Integer expectedLosDays;

    @Column(name = "isolation_requirement", length = 64)
    private String isolationRequirement;

    @Column(name = "special_care_requirement", length = 64)
    private String specialCareRequirement;

    @Column(name = "admission_reason", columnDefinition = "text")
    private String admissionReason;

    @Column(name = "chief_complaint", columnDefinition = "text")
    private String chiefComplaint;

    @Column(name = "symptoms_duration", length = 64)
    private String symptomsDuration;

    @Column(name = "provisional_diagnosis", columnDefinition = "text")
    private String provisionalDiagnosis;

    @Column(name = "final_diagnosis", columnDefinition = "text")
    private String finalDiagnosis;

    @Column(name = "planned_procedure", columnDefinition = "text")
    private String plannedProcedure;

    @Column(name = "admission_status", nullable = false, length = 32)
    private String admissionStatus = "ADMITTED";

    @Column(name = "checklist_status", nullable = false, length = 32)
    private String checklistStatus = "COMPLETE";

    @Column(name = "remarks", columnDefinition = "text")
    private String remarks;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "special_admission_json", columnDefinition = "jsonb")
    private String specialAdmissionJson;

    public AdmissionMetadata() {
    }

    public UUID getAdmissionId() { return admissionId; }
    public void setAdmissionId(UUID admissionId) { this.admissionId = admissionId; }

    public UUID getEncounterId() { return encounterId; }
    public void setEncounterId(UUID encounterId) { this.encounterId = encounterId; }

    public String getAdmissionNumber() { return admissionNumber; }
    public void setAdmissionNumber(String admissionNumber) { this.admissionNumber = admissionNumber; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getBranchId() { return branchId; }
    public void setBranchId(String branchId) { this.branchId = branchId; }

    public Instant getAdmissionDateTime() { return admissionDateTime; }
    public void setAdmissionDateTime(Instant admissionDateTime) { this.admissionDateTime = admissionDateTime; }

    public String getAdmissionType() { return admissionType; }
    public void setAdmissionType(String admissionType) { this.admissionType = admissionType; }

    public String getAdmissionCategory() { return admissionCategory; }
    public void setAdmissionCategory(String admissionCategory) { this.admissionCategory = admissionCategory; }

    public String getAdmissionSource() { return admissionSource; }
    public void setAdmissionSource(String admissionSource) { this.admissionSource = admissionSource; }

    public String getReferringHospital() { return referringHospital; }
    public void setReferringHospital(String referringHospital) { this.referringHospital = referringHospital; }

    public String getReferringDoctor() { return referringDoctor; }
    public void setReferringDoctor(String referringDoctor) { this.referringDoctor = referringDoctor; }

    public String getAttendingDoctorStaffId() { return attendingDoctorStaffId; }
    public void setAttendingDoctorStaffId(String attendingDoctorStaffId) { this.attendingDoctorStaffId = attendingDoctorStaffId; }

    public String getConsultingDoctorStaffId() { return consultingDoctorStaffId; }
    public void setConsultingDoctorStaffId(String consultingDoctorStaffId) { this.consultingDoctorStaffId = consultingDoctorStaffId; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public String getSpeciality() { return speciality; }
    public void setSpeciality(String speciality) { this.speciality = speciality; }

    public String getNursingStation() { return nursingStation; }
    public void setNursingStation(String nursingStation) { this.nursingStation = nursingStation; }

    public String getWard() { return ward; }
    public void setWard(String ward) { this.ward = ward; }

    public String getRoomNumber() { return roomNumber; }
    public void setRoomNumber(String roomNumber) { this.roomNumber = roomNumber; }

    public String getBedNumber() { return bedNumber; }
    public void setBedNumber(String bedNumber) { this.bedNumber = bedNumber; }

    public String getBedCategory() { return bedCategory; }
    public void setBedCategory(String bedCategory) { this.bedCategory = bedCategory; }

    public String getBedOccupancyStatus() { return bedOccupancyStatus; }
    public void setBedOccupancyStatus(String bedOccupancyStatus) { this.bedOccupancyStatus = bedOccupancyStatus; }

    public Integer getExpectedLosDays() { return expectedLosDays; }
    public void setExpectedLosDays(Integer expectedLosDays) { this.expectedLosDays = expectedLosDays; }

    public String getIsolationRequirement() { return isolationRequirement; }
    public void setIsolationRequirement(String isolationRequirement) { this.isolationRequirement = isolationRequirement; }

    public String getSpecialCareRequirement() { return specialCareRequirement; }
    public void setSpecialCareRequirement(String specialCareRequirement) { this.specialCareRequirement = specialCareRequirement; }

    public String getAdmissionReason() { return admissionReason; }
    public void setAdmissionReason(String admissionReason) { this.admissionReason = admissionReason; }

    public String getChiefComplaint() { return chiefComplaint; }
    public void setChiefComplaint(String chiefComplaint) { this.chiefComplaint = chiefComplaint; }

    public String getSymptomsDuration() { return symptomsDuration; }
    public void setSymptomsDuration(String symptomsDuration) { this.symptomsDuration = symptomsDuration; }

    public String getProvisionalDiagnosis() { return provisionalDiagnosis; }
    public void setProvisionalDiagnosis(String provisionalDiagnosis) { this.provisionalDiagnosis = provisionalDiagnosis; }

    public String getFinalDiagnosis() { return finalDiagnosis; }
    public void setFinalDiagnosis(String finalDiagnosis) { this.finalDiagnosis = finalDiagnosis; }

    public String getPlannedProcedure() { return plannedProcedure; }
    public void setPlannedProcedure(String plannedProcedure) { this.plannedProcedure = plannedProcedure; }

    public String getAdmissionStatus() { return admissionStatus; }
    public void setAdmissionStatus(String admissionStatus) { this.admissionStatus = admissionStatus; }

    public String getChecklistStatus() { return checklistStatus; }
    public void setChecklistStatus(String checklistStatus) { this.checklistStatus = checklistStatus; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getSpecialAdmissionJson() { return specialAdmissionJson; }
    public void setSpecialAdmissionJson(String specialAdmissionJson) { this.specialAdmissionJson = specialAdmissionJson; }
}
