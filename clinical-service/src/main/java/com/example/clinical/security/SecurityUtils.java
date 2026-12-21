package com.example.clinical.security;

import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.exception.UnauthorizedClinicalOperationException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Set;

public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static ClinicalPrincipal getCurrentPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof ClinicalPrincipal principal)) {
            throw new UnauthorizedClinicalOperationException("No verified clinical principal found in security context");
        }
        return principal;
    }

    public static Long getAuthenticatedUserId() {
        ClinicalPrincipal principal = getCurrentPrincipal();
        try {
            return Long.parseLong(principal.userId());
        } catch (NumberFormatException e) {
            throw new UnauthorizedClinicalOperationException("Invalid numeric userId claim in principal: " + principal.userId());
        }
    }

    public static String getAuthenticatedStaffId() {
        return getCurrentPrincipal().staffId();
    }

    public static AuthorRole getValidatedClinicalRole() {
        ClinicalPrincipal principal = getCurrentPrincipal();
        Set<String> roles = principal.roles();
        if (roles == null || roles.isEmpty()) {
            throw new UnauthorizedClinicalOperationException("No roles assigned to authenticated principal");
        }
        if (roles.contains("DOCTOR")) {
            return AuthorRole.DOCTOR;
        }
        if (roles.contains("PATHOLOGIST")) {
            return AuthorRole.PATHOLOGIST;
        }
        if (roles.contains("LAB_TECHNICIAN")) {
            return AuthorRole.LAB_TECHNICIAN;
        }
        if (roles.contains("PHARMACIST")) {
            return AuthorRole.PHARMACIST;
        }
        if (roles.contains("NURSE")) {
            return AuthorRole.NURSE;
        }
        if (roles.contains("ADMIN") || roles.contains("ADMINISTRATIVE")) {
            return AuthorRole.DOCTOR;
        }
        throw new UnauthorizedClinicalOperationException("Actor role(s) " + roles + " not permitted for clinical record operations");
    }

    public static AuthorRole getAuthenticatedClinicalRole() {
        return getValidatedClinicalRole();
    }

    public static boolean isPatientCaller() {
        ClinicalPrincipal principal = getCurrentPrincipal();
        Set<String> roles = principal.roles();
        return roles != null && roles.contains("PATIENT") && !roles.contains("DOCTOR") && !roles.contains("NURSE");
    }

    public static void requirePatientOrClinicalAccess() {
        ClinicalPrincipal principal = getCurrentPrincipal();
        Set<String> roles = principal.roles();
        if (roles == null || roles.isEmpty()) {
            throw new UnauthorizedClinicalOperationException("No roles assigned to authenticated principal");
        }
        if (roles.contains("PATIENT")) {
            return;
        }
        getValidatedClinicalRole();
    }

    public static void validateRoleForEntryType(AuthorRole role, EntryType entryType) {
        if (entryType.isDoctorType() && role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Role " + role + " is not authorized to create doctor entry type " + entryType);
        }
        if (entryType.isNurseType() && role != AuthorRole.NURSE && role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Role " + role + " is not authorized to create nurse entry type " + entryType);
        }
        if (entryType.isLabTechType() && role != AuthorRole.LAB_TECHNICIAN && role != AuthorRole.PATHOLOGIST && role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Role " + role + " is not authorized to create laboratory entry type " + entryType);
        }
        if (entryType.isPathologistType() && role != AuthorRole.PATHOLOGIST && role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Role " + role + " is not authorized to sign pathology report entry type " + entryType);
        }
    }
}
