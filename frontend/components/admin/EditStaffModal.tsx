"use client";

import React, { useState, useEffect } from "react";
import { 
  X, 
  User, 
  Mail, 
  Phone, 
  Building, 
  Briefcase, 
  CheckCircle2, 
  AlertCircle, 
  Loader2 
} from "lucide-react";
import { updateStaff, UpdateStaffPayload } from "@/lib/api/staffApi";
import { StaffMember } from "@/pages/addmedicformpage/AddMedicFormPage";

interface EditStaffModalProps {
  isOpen: boolean;
  staff: StaffMember | null;
  onClose: () => void;
  onStaffUpdated: (updated: StaffMember) => void;
}

export function EditStaffModal({ isOpen, staff, onClose, onStaffUpdated }: EditStaffModalProps) {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    contactNumber: "",
    dateOfBirth: "",
    role: "DOCTOR",
    department: "",
    designation: "",
    accessLevel: "STANDARD",
    status: "ACTIVE",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (staff) {
      const roleUpperMap: Record<string, string> = {
        "Doctor": "DOCTOR",
        "Nurse": "NURSE",
        "Pathologist": "PATHOLOGIST",
        "Insurance Coord.": "INSURANCE_COORDINATOR",
        "Administrative": "ADMINISTRATIVE",
        "Lab Technician": "LAB_TECHNICIAN",
      };

      setFormData({
        fullName: staff.name || "",
        email: staff.email || "",
        contactNumber: "",
        dateOfBirth: "",
        role: roleUpperMap[staff.role] || staff.role.toUpperCase(),
        department: staff.dept || "General Medicine",
        designation: staff.subDept || "",
        accessLevel: "STANDARD",
        status: staff.status === "Inactive" ? "INACTIVE" : "ACTIVE",
      });
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [staff]);

  if (!isOpen || !staff) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.department.trim() || !formData.designation.trim()) {
      setErrorMessage("Please complete all required fields (Name, Department, Designation).");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const payload: UpdateStaffPayload = {
        fullName: formData.fullName.trim(),
        contactNumber: formData.contactNumber.trim() || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
        role: formData.role,
        department: formData.department.trim(),
        designation: formData.designation.trim(),
        accessLevel: formData.accessLevel,
        status: formData.status,
      };

      const targetId = staff.dbId || staff.id;
      const response = await updateStaff(targetId, payload);

      const roleDisplayMap: Record<string, string> = {
        DOCTOR: "Doctor",
        NURSE: "Nurse",
        PATHOLOGIST: "Pathologist",
        INSURANCE_COORDINATOR: "Insurance Coord.",
        ADMINISTRATIVE: "Administrative",
        LAB_TECHNICIAN: "Lab Technician",
      };

      const updatedMember: StaffMember = {
        ...staff,
        name: response.fullName || formData.fullName,
        dept: response.department || formData.department,
        subDept: response.designation || formData.designation,
        role: roleDisplayMap[response.role] || response.role || formData.role,
        status: response.status === "INACTIVE" ? "Inactive" : "Active",
      };

      setSuccessMessage("Staff details updated successfully.");
      setTimeout(() => {
        onStaffUpdated(updatedMember);
        onClose();
      }, 500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update staff member";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4 overflow-y-auto font-sans">
      <div className="relative w-full max-w-xl bg-white rounded-[3px] shadow-none border border-[#D1D5DB] overflow-hidden">
        
        {/* Header */}
        <div className="px-4 py-3 bg-[#F9FAFB] border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h3 className="text-[14px] font-bold text-[#111827]">Edit Staff Record</h3>
            <p className="text-[11px] text-[#6B7280] font-mono">Staff ID: {staff.id}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-[12px] text-[#374151]">
          {errorMessage && (
            <div className="p-2.5 rounded-[3px] bg-[#FEF2F2] border border-[#FCA5A5] text-[#DC2626] flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-2.5 rounded-[3px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center gap-2">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Email Address (Immutable)
              </label>
              <input
                type="email"
                disabled
                value={formData.email}
                className="w-full bg-[#F3F4F6] border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#6B7280] cursor-not-allowed font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Role Classification *
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                <option value="DOCTOR">Doctor</option>
                <option value="NURSE">Nurse</option>
                <option value="PATHOLOGIST">Pathologist</option>
                <option value="INSURANCE_COORDINATOR">Insurance Coordinator</option>
                <option value="ADMINISTRATIVE">Administrative</option>
                <option value="LAB_TECHNICIAN">Lab Technician</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Operational Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="PENDING">Pending Verification</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Department *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Cardiology, Neurology"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Designation / Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Senior Consultant, Lead Resident"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Contact Phone
              </label>
              <input
                type="tel"
                placeholder="+1 (555) 000-0000"
                value={formData.contactNumber}
                onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#374151] mb-1">
                Access Level
              </label>
              <select
                value={formData.accessLevel}
                onChange={(e) => setFormData({ ...formData, accessLevel: e.target.value })}
                className="w-full bg-white border border-[#D1D5DB] rounded-[3px] px-2.5 py-1.5 text-[12px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                <option value="STANDARD">Standard Station Access</option>
                <option value="ELEVATED">Elevated Clinical Access</option>
                <option value="UNRESTRICTED">Unrestricted Hospital Clearance</option>
              </select>
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-[12px] font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-[3px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-1.5 text-[12px] font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 rounded-[3px] flex items-center gap-1.5 cursor-pointer"
            >
              {isLoading && <Loader2 size={13} className="animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
