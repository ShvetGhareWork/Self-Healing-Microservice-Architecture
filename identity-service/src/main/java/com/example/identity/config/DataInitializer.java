package com.example.identity.config;

import com.example.identity.entity.Department;
import com.example.identity.entity.Staff;
import com.example.identity.entity.User;
import com.example.identity.entity.type.AccessLevelType;
import com.example.identity.entity.type.AuthProviderType;
import com.example.identity.entity.type.LoginMethodType;
import com.example.identity.entity.type.RoleType;
import com.example.identity.entity.type.StaffStatusType;
import com.example.identity.repository.DepartmentRepository;
import com.example.identity.repository.StaffRepository;
import com.example.identity.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.example.identity.entity.AdminAuditLog;
import com.example.identity.repository.AdminAuditLogRepository;
import java.util.Set;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final StaffRepository staffRepository;
    private final DepartmentRepository departmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final AdminAuditLogRepository auditLogRepository;

    public DataInitializer(UserRepository userRepository,
                           StaffRepository staffRepository,
                           DepartmentRepository departmentRepository,
                           PasswordEncoder passwordEncoder,
                           AdminAuditLogRepository auditLogRepository) {
        this.userRepository = userRepository;
        this.staffRepository = staffRepository;
        this.departmentRepository = departmentRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogRepository = auditLogRepository;
    }

    @Override
    public void run(String... args) {
        seedDefaultAdmin();
        Department inpatientDept = ensureDepartment("Inpatient Ward", "INP");
        seedDefaultDoctor(inpatientDept);
        seedDefaultNurse(inpatientDept);
        seedDefaultPatient();
        seedInitialAuditLogs();
    }

    private Department ensureDepartment(String name, String code) {
        return departmentRepository.findByNameIgnoreCase(name)
                .orElseGet(() -> {
                    com.example.identity.entity.Department d = new com.example.identity.entity.Department();
                    d.setName(name);
                    d.setCode(code);
                    return departmentRepository.save(d);
                });
    }

    public void seedDefaultAdmin() {
        String adminEmail = "admin@medicore.org";
        String adminStaffId = "ADM-2026-0001";
        String adminUsername = "admin";

        // Find existing admin if present
        User admin = userRepository.findByUsername(adminEmail)
                .or(() -> userRepository.findByStaffId(adminStaffId))
                .or(() -> userRepository.findByEmail(adminEmail))
                .or(() -> userRepository.findByUsername(adminUsername))
                .orElse(null);

        if (admin == null) {
            log.info("Creating default Super Administrator account...");
            admin = User.builder()
                    .username(adminEmail)
                    .email(adminEmail)
                    .fullName("Hospital Super Administrator")
                    .staffId(adminStaffId)
                    .password(passwordEncoder.encode("Admin@12345"))
                    .providerType(AuthProviderType.EMAIL)
                    .roles(Set.of(RoleType.ADMIN, RoleType.ADMINISTRATIVE))
                    .accessLevel(AccessLevelType.FULL)
                    .loginMethod(LoginMethodType.PASSWORD)
                    .badgeToken("ADMIN-BADGE-0001")
                    .status(StaffStatusType.ACTIVE)
                    .department("Administration")
                    .designation("Chief Medical Administrator")
                    .build();
            admin.setFailedLoginAttempts(0);
            admin.setLockedUntil(null);
        } else {
            log.info("Updating & resetting default Super Administrator account credentials...");
            admin.setPassword(passwordEncoder.encode("Admin@12345"));
            admin.setRoles(Set.of(RoleType.ADMIN, RoleType.ADMINISTRATIVE));
            admin.setAccessLevel(AccessLevelType.FULL);
            admin.setBadgeToken("ADMIN-BADGE-0001");
            admin.setStaffId(adminStaffId);
            admin.setStatus(StaffStatusType.ACTIVE);
            admin.setFailedLoginAttempts(0);
            admin.setLockedUntil(null);
        }

        userRepository.save(admin);
        log.info("==================================================================");
        log.info(" DEFAULT ADMIN ACCOUNT READY:");
        log.info(" Username / Email: {}", admin.getUsername());
        log.info(" Staff ID:         {}", adminStaffId);
        log.info(" Password:         Admin@12345");
        log.info(" Badge Token:      ADMIN-BADGE-0001");
        log.info(" Roles:            ADMIN, ADMINISTRATIVE");
        log.info("==================================================================");
    }

    public void seedDefaultDoctor(Department department) {
        String docStaffId = "DOC-2026-0001";
        String docEmail = "sarah.connor@hospital.org";
        String docBadge = "17ccc4aeab6c4147b1f0548bd85747b9564b94b9163e4b5e";

        User docUser = userRepository.findByStaffId(docStaffId)
                .or(() -> userRepository.findByEmail(docEmail))
                .orElse(null);

        if (docUser == null) {
            log.info("Creating default Doctor user account (DOC-2026-0001)...");
            docUser = User.builder()
                    .username(docEmail)
                    .email(docEmail)
                    .fullName("Dr. Sarah Connor")
                    .staffId(docStaffId)
                    .password(passwordEncoder.encode("Doctor@12345"))
                    .providerType(AuthProviderType.EMAIL)
                    .roles(Set.of(RoleType.DOCTOR))
                    .accessLevel(AccessLevelType.FULL)
                    .loginMethod(LoginMethodType.BADGE_QR)
                    .badgeToken(docBadge)
                    .badgeVersion(1)
                    .status(StaffStatusType.ACTIVE)
                    .department(department.getName())
                    .designation("Attending Physician")
                    .build();
        } else {
            docUser.setBadgeToken(docBadge);
            docUser.setStaffId(docStaffId);
            docUser.setStatus(StaffStatusType.ACTIVE);
            docUser.setRoles(Set.of(RoleType.DOCTOR));
        }
        userRepository.save(docUser);

        // Ensure Staff entity also exists
        Staff staff = staffRepository.findByStaffId(docStaffId)
                .or(() -> staffRepository.findByEmail(docEmail))
                .orElse(null);

        if (staff == null) {
            staff = new Staff();
            staff.setStaffId(docStaffId);
            staff.setFullName("Dr. Sarah Connor");
            staff.setEmail(docEmail);
            staff.setRole(RoleType.DOCTOR);
            staff.setDepartment(department);
            staff.setDesignation("Attending Physician");
            staff.setAccessLevel(AccessLevelType.FULL);
            staff.setLoginMethod(LoginMethodType.BADGE_QR);
            staff.setStatus(StaffStatusType.ACTIVE);
            staffRepository.save(staff);
        }
        log.info(" DEFAULT DOCTOR ACCOUNT READY: {} | Badge: {}", docStaffId, docBadge);
    }

    public void seedDefaultNurse(Department department) {
        String nurseStaffId = "NRS-2026-0001";
        String nurseEmail = "florence.nightingale@hospital.org";
        String nurseBadge = "0078de3049c045cd82db39c262025598a63b68ae52870518";

        User nurseUser = userRepository.findByStaffId(nurseStaffId)
                .or(() -> userRepository.findByEmail(nurseEmail))
                .orElse(null);

        if (nurseUser == null) {
            log.info("Creating default Nurse user account (NRS-2026-0001)...");
            nurseUser = User.builder()
                    .username(nurseEmail)
                    .email(nurseEmail)
                    .fullName("Nurse Florence Nightingale")
                    .staffId(nurseStaffId)
                    .password(passwordEncoder.encode("Nurse@12345"))
                    .providerType(AuthProviderType.EMAIL)
                    .roles(Set.of(RoleType.NURSE))
                    .accessLevel(AccessLevelType.STANDARD)
                    .loginMethod(LoginMethodType.BADGE_QR)
                    .badgeToken(nurseBadge)
                    .badgeVersion(1)
                    .status(StaffStatusType.ACTIVE)
                    .department(department.getName())
                    .designation("Senior Staff Nurse")
                    .build();
        } else {
            nurseUser.setBadgeToken(nurseBadge);
            nurseUser.setStaffId(nurseStaffId);
            nurseUser.setStatus(StaffStatusType.ACTIVE);
            nurseUser.setRoles(Set.of(RoleType.NURSE));
        }
        userRepository.save(nurseUser);

        // Ensure Staff entity also exists
        Staff staff = staffRepository.findByStaffId(nurseStaffId)
                .or(() -> staffRepository.findByEmail(nurseEmail))
                .orElse(null);

        if (staff == null) {
            staff = new Staff();
            staff.setStaffId(nurseStaffId);
            staff.setFullName("Nurse Florence Nightingale");
            staff.setEmail(nurseEmail);
            staff.setRole(RoleType.NURSE);
            staff.setDepartment(department);
            staff.setDesignation("Senior Staff Nurse");
            staff.setAccessLevel(AccessLevelType.STANDARD);
            staff.setLoginMethod(LoginMethodType.BADGE_QR);
            staff.setStatus(StaffStatusType.ACTIVE);
            staffRepository.save(staff);
        }
        log.info(" DEFAULT NURSE ACCOUNT READY:  {} | Badge: {}", nurseStaffId, nurseBadge);
    }

    public void seedDefaultPatient() {
        String patientCode = "PT-2026-0001";
        String patientEmail = "patient@medicore.org";

        User patientUser = userRepository.findByStaffId(patientCode)
                .or(() -> userRepository.findByEmail(patientEmail))
                .or(() -> userRepository.findByUsername(patientEmail))
                .orElse(null);

        if (patientUser == null) {
            log.info("Creating default Patient Portal account (PT-2026-0001)...");
            patientUser = User.builder()
                    .username(patientEmail)
                    .email(patientEmail)
                    .fullName("Robert Karlos")
                    .staffId(patientCode)
                    .password(passwordEncoder.encode("Patient@12345"))
                    .providerType(AuthProviderType.EMAIL)
                    .roles(Set.of(RoleType.PATIENT))
                    .accessLevel(AccessLevelType.STANDARD)
                    .loginMethod(LoginMethodType.PASSWORD)
                    .status(StaffStatusType.ACTIVE)
                    .build();
        } else {
            patientUser.setPassword(passwordEncoder.encode("Patient@12345"));
            patientUser.setStaffId(patientCode);
            patientUser.setRoles(Set.of(RoleType.PATIENT));
            patientUser.setStatus(StaffStatusType.ACTIVE);
            patientUser.setFailedLoginAttempts(0);
            patientUser.setLockedUntil(null);
        }

        userRepository.save(patientUser);
        log.info("==================================================================");
        log.info(" DEFAULT PATIENT PORTAL ACCOUNT READY:");
        log.info(" Username / Email: {}", patientEmail);
        log.info(" Patient Code:     {}", patientCode);
        log.info(" Password:         Patient@12345");
        log.info("==================================================================");
    }

    public void seedInitialAuditLogs() {
        if (auditLogRepository.count() == 0) {
            log.info("Initializing baseline HIPAA compliance audit logs...");
            auditLogRepository.save(new AdminAuditLog("SYSTEM_BOOT", "SYSTEM", null, "SYSTEM", "SUCCESS", "Hospital Identity Gateway and HIPAA Audit Telemetry service initialized"));
            auditLogRepository.save(new AdminAuditLog("ADMIN_REGISTERED", "admin@medicore.org", null, "ADMIN, ADMINISTRATIVE", "SUCCESS", "Default Super Administrator account provisioned (ADM-2026-0001)"));
            auditLogRepository.save(new AdminAuditLog("SECURITY_POLICY_ENFORCED", "ADM-2026-0001", null, "ADMIN", "SUCCESS", "Role-Based Access Control and Session Telemetry activated"));
            auditLogRepository.save(new AdminAuditLog("STAFF_PROVISIONED", "DOC-2026-0001", null, "DOCTOR", "SUCCESS", "Attending Physician Dr. Sarah Connor registered with Point-of-Care QR credential"));
            auditLogRepository.save(new AdminAuditLog("STAFF_PROVISIONED", "NRS-2026-0001", null, "NURSE", "SUCCESS", "Senior Staff Nurse Florence Nightingale registered with Point-of-Care Bedside credential"));
            auditLogRepository.save(new AdminAuditLog("LOGIN_SUCCESS", "admin@medicore.org", null, "ADMIN", "SUCCESS", "Super Administrator initial console session verified"));
        }
    }
}
