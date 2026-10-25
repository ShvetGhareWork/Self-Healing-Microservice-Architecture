'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Search, Plus, RefreshCw, Loader2, Sparkles } from 'lucide-react';
import { AddMedicModal, StaffMember } from '../addmedicformpage/AddMedicFormPage';
import { EditStaffModal } from '../../components/admin/EditStaffModal';
import { getStaffList, deactivateStaff, deleteStaff, resendStaffCredentials } from '../../lib/api/staffApi';
import ThemedSelect from '../../components/ui/ThemedSelect';

const INITIAL_STAFF: StaffMember[] = [
    {
        name: 'Nurse Florence Nightingale',
        email: 'florence.nightingale@hospital.org',
        id: 'NRS-2026-0001',
        role: 'Nurse',
        roleColor: 'text-slate-700',
        dept: 'Inpatient Ward',
        subDept: 'Charge Nurse',
        status: 'Active',
        statusColor: 'text-slate-700',
        statusDot: 'bg-emerald-600',
        date: '2026-10-23',
        initials: 'FN'
    },
    {
        name: 'Dr. Edgar Reige',
        email: 'ghareshvet2006@gmail.com',
        id: 'DOC-2026-0001',
        role: 'Doctor',
        roleColor: 'text-slate-700',
        dept: 'Cardiology & Vascular Surgery',
        subDept: 'Chief Attending',
        status: 'Active',
        statusColor: 'text-slate-700',
        statusDot: 'bg-emerald-600',
        date: '2026-10-23',
        initials: 'ER'
    }
];

function mapApiItemToStaffMember(item: any): StaffMember {
    const roleDisplayMap: Record<string, string> = {
        DOCTOR: 'Doctor',
        NURSE: 'Nurse',
        PATHOLOGIST: 'Pathologist',
        INSURANCE_COORDINATOR: 'Insurance Coord.',
        ADMINISTRATIVE: 'Administrative',
        LAB_TECHNICIAN: 'Lab Technician',
        PATIENT: 'Patient',
        ADMIN: 'Admin'
    };

    const nameParts = (item.fullName || '').replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Prof\.)\s*/i, '').trim().split(' ');
    const initials = nameParts.length >= 2
        ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
        : (item.fullName || 'ST').slice(0, 2).toUpperCase();

    const roleStr = item.role || 'DOCTOR';
    const statusStr = item.status === 'INACTIVE' ? 'Inactive' : item.status === 'PENDING' ? 'Pending' : 'Active';

    const formattedDate = item.createdAt
        ? new Date(item.createdAt).toISOString().split('T')[0]
        : 'Just Now';

    return {
        name: item.fullName || 'Unknown Staff',
        email: item.email || '',
        id: item.staffId || 'STF-0000',
        dbId: item.id,
        role: roleDisplayMap[roleStr] || roleStr,
        roleColor: 'text-slate-700',
        dept: item.department || 'General',
        subDept: item.designation || '',
        status: statusStr,
        statusColor: statusStr === 'Active' ? 'text-slate-700' : 'text-slate-500',
        statusDot: statusStr === 'Active' ? 'bg-emerald-600' : 'bg-slate-400',
        date: formattedDate,
        initials: initials,
        avatarUrl: item.photoUrl || undefined,
        createdById: item.createdById,
        createdByName: item.createdByName,
        createdByEmail: item.createdByEmail
    };
}

export default function StaffDashboard() {
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [staffList, setStaffList] = useState<StaffMember[]>(INITIAL_STAFF);
    const [totalElements, setTotalElements] = useState<number>(INITIAL_STAFF.length);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedRole, setSelectedRole] = useState('All Roles');
    const [selectedDept, setSelectedDept] = useState('All Departments');
    const [selectedStatus, setSelectedStatus] = useState('All Statuses');
    const [activePage, setActivePage] = useState(1);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [resendingStaffId, setResendingStaffId] = useState<string | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setActivePage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const fetchStaffData = useCallback(async () => {
        setIsLoading(true);
        try {
            const data = await getStaffList({
                role: selectedRole,
                department: selectedDept,
                status: selectedStatus,
                search: debouncedSearch,
                page: activePage - 1,
                size: 20
            });

            if (data && data.content && data.content.length > 0) {
                const apiMembers = data.content.map(mapApiItemToStaffMember);
                setStaffList(apiMembers);
                setTotalElements(data.totalElements || apiMembers.length);
                setTotalPages(data.totalPages || 1);
            }
        } catch (err) {
            console.warn("API fetch unavailable, using current staff list:", err);
        } finally {
            setIsLoading(false);
        }
    }, [selectedRole, selectedDept, selectedStatus, debouncedSearch, activePage]);

    useEffect(() => {
        fetchStaffData();
    }, [fetchStaffData]);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleStaffAdded = (newStaff: StaffMember) => {
        setStaffList(prev => [newStaff, ...prev]);
        setTotalElements(prev => prev + 1);
        showToast(`Staff member "${newStaff.name}" added successfully!`);
        fetchStaffData();
    };

    const handleEdit = (staff: StaffMember) => {
        setEditingStaff(staff);
        setIsEditModalOpen(true);
    };

    const handleStaffUpdated = (updated: StaffMember) => {
        setStaffList(prev => prev.map(s => s.id === updated.id ? updated : s));
        showToast(`Staff member "${updated.name}" updated successfully!`);
        fetchStaffData();
    };

    const handleDeactivate = async (staff: StaffMember) => {
        if (!confirm(`Deactivate "${staff.name}"? This will disable their active credentials.`)) return;
        try {
            const targetId = staff.dbId || staff.id;
            await deactivateStaff(targetId);
            setStaffList(prev => prev.map(s => s.id === staff.id ? { ...s, status: 'Inactive', statusColor: 'text-slate-500', statusDot: 'bg-slate-400' } : s));
            showToast(`"${staff.name}" has been marked Inactive.`);
        } catch (err: any) {
            showToast(`Failed to deactivate: ${err.message}`);
        }
    };

    const handleResendCredentials = async (staff: StaffMember) => {
        setResendingStaffId(staff.id);
        try {
            const targetId = staff.dbId || staff.id;
            await resendStaffCredentials(targetId);
            showToast(`Fresh QR credentials & login badge sent to ${staff.email}`);
        } catch (err: any) {
            showToast(`Failed to resend credentials: ${err.message}`);
        } finally {
            setResendingStaffId(null);
        }
    };

    const filteredStaff = useMemo(() => {
        return staffList.filter(staff => {
            const matchesSearch =
                staff.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                staff.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                staff.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                staff.dept.toLowerCase().includes(searchQuery.toLowerCase());

            const matchesRole = selectedRole === 'All Roles' || staff.role.toLowerCase() === selectedRole.toLowerCase();
            const matchesDept = selectedDept === 'All Departments' || staff.dept.toLowerCase().includes(selectedDept.toLowerCase());
            const matchesStatus = selectedStatus === 'All Statuses' || staff.status.toLowerCase() === selectedStatus.toLowerCase();

            return matchesSearch && matchesRole && matchesDept && matchesStatus;
        });
    }, [staffList, searchQuery, selectedRole, selectedDept, selectedStatus]);

    // Departmental distribution calculation
    const departmentStats = useMemo(() => {
        const counts: Record<string, number> = {};
        const total = staffList.length || 1;
        staffList.forEach(s => {
            const d = s.dept || 'General';
            counts[d] = (counts[d] || 0) + 1;
        });
        return Object.entries(counts).map(([name, count]) => ({
            name,
            count,
            percent: ((count / total) * 100).toFixed(1)
        }));
    }, [staffList]);

    const registeredNursesCount = useMemo(() => {
        return staffList.filter(s => s.role.toLowerCase().includes('nurse')).length;
    }, [staffList]);

    return (
        <div className="w-full space-y-3 font-sans text-slate-900">
            {/* TOAST NOTIFICATION */}
            {toastMessage && (
                <div
                    role="status"
                    className="fixed bottom-4 right-4 z-[120] bg-slate-900 text-white px-4 py-2.5 rounded-[3px] border border-slate-700 shadow-md text-xs flex items-center gap-2"
                >
                    <Sparkles size={14} className="text-blue-400" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Header: Exact Match to Reference */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                    <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                        HOSPITAL STAFF DIRECTORY & DEPARTMENT ALLOCATION
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Administrative roster of credentialed physicians, registered nurses, and clinical staff.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchStaffData}
                        disabled={isLoading}
                        aria-label="Refresh staff directory"
                        className="px-3 py-1.5 border border-[#D1D5DB] bg-white text-slate-700 rounded-[3px] text-xs font-medium hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                        <RefreshCw size={13} className={isLoading ? "animate-spin text-slate-500" : "text-slate-500"} />
                        <span>Refresh</span>
                    </button>

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        aria-label="Add staff member"
                        className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-[3px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus size={14} strokeWidth={2.5} />
                        <span>Add Staff Member</span>
                    </button>
                </div>
            </div>

            {/* Metrics Strip: 3 Rectangular 1px Bordered Boxes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        TOTAL STAFF RECORDS
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                        {totalElements}
                    </div>
                </div>

                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        ACTIVE ON PAGE
                    </div>
                    <div className="text-2xl font-bold text-emerald-700 mt-1">
                        {filteredStaff.length}
                    </div>
                </div>

                <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        REGISTERED NURSES
                    </div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">
                        {registeredNursesCount}
                    </div>
                </div>
            </div>

            {/* Departmental Staff Allocation Block */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100">
                    <span className="font-bold text-slate-900 text-xs">
                        Departmental Staff Allocation (Real Sample)
                    </span>
                    <span className="text-[11px] text-slate-500">
                        {departmentStats.length} roles mapped
                    </span>
                </div>

                <div className="space-y-2 pt-0.5">
                    {departmentStats.map((dept, idx) => (
                        <div key={dept.name} className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-slate-800">
                                <span className="font-medium text-slate-900">{dept.name}</span>
                                <span className="font-mono text-[11px] text-slate-500">
                                    {dept.count} ({dept.percent}%)
                                </span>
                            </div>
                            <div className="w-full bg-slate-100 h-1.5 rounded-none overflow-hidden">
                                <div
                                    className={`h-full ${idx % 2 === 0 ? 'bg-[#1D4ED8]' : 'bg-emerald-600'}`}
                                    style={{ width: `${dept.percent}%` }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 flex-1 max-w-lg">
                    <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search name, Staff ID, email..."
                            className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                        />
                    </div>

                    <ThemedSelect
                        value={selectedRole}
                        onChange={(val) => { setSelectedRole(val); setActivePage(1); }}
                        options={[
                            { value: "All Roles", label: "All Roles" },
                            { value: "Doctor", label: "Doctor" },
                            { value: "Nurse", label: "Nurse" },
                            { value: "Pathologist", label: "Pathologist" },
                            { value: "Administrative", label: "Administrative" },
                        ]}
                        className="min-w-[130px]"
                    />

                    <ThemedSelect
                        value={selectedStatus}
                        onChange={(val) => { setSelectedStatus(val); setActivePage(1); }}
                        options={[
                            { value: "All Statuses", label: "All Statuses" },
                            { value: "Active", label: "Active" },
                            { value: "Inactive", label: "Inactive" },
                        ]}
                        className="min-w-[130px]"
                    />
                </div>

                <div className="text-[11px] text-slate-500 text-right">
                    Showing {filteredStaff.length} of {totalElements} registered staff
                </div>
            </div>

            {/* Staff Table: Dense 1px Bordered EHR Format */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <div className="overflow-x-auto w-full">
                    {isLoading && (
                        <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                            <Loader2 size={14} className="animate-spin text-[#1D4ED8]" />
                            <span>Loading staff roster...</span>
                        </div>
                    )}
                    <table className="w-full text-left border-collapse min-w-[750px]">
                        <thead>
                            <tr className="bg-slate-50 border-b border-[#D1D5DB] text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                <th className="px-3 py-2">STAFF ID</th>
                                <th className="px-3 py-2">FULL NAME & EMAIL</th>
                                <th className="px-3 py-2">ROLE</th>
                                <th className="px-3 py-2">DEPARTMENT</th>
                                <th className="px-3 py-2 text-right">ACTIONS</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-xs">
                            {filteredStaff.length > 0 ? (
                                filteredStaff.map((staff) => (
                                    <tr key={staff.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="px-3 py-2 font-mono text-xs font-bold text-slate-900">
                                            {staff.id}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="font-semibold text-slate-900">
                                                {staff.name}
                                            </div>
                                            <div className="font-mono text-[11px] text-slate-500">
                                                {staff.email}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 font-mono text-xs text-slate-700">
                                            [{staff.role}]
                                        </td>
                                        <td className="px-3 py-2 text-slate-800">
                                            {staff.dept}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <div className="flex items-center justify-end gap-3 text-xs">
                                                <button
                                                    onClick={() => handleEdit(staff)}
                                                    className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => handleResendCredentials(staff)}
                                                    disabled={resendingStaffId === staff.id}
                                                    className="text-[#1D4ED8] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium disabled:opacity-50"
                                                >
                                                    {resendingStaffId === staff.id ? 'Sending...' : 'Credentials'}
                                                </button>
                                                <button
                                                    onClick={() => handleDeactivate(staff)}
                                                    className="text-[#DC2626] hover:underline cursor-pointer bg-transparent border-none p-0 font-medium"
                                                >
                                                    Deactivate
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center text-slate-400 text-xs">
                                        No staff members match the current search or filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Table Footer / Pagination */}
                <div className="px-3 py-2 border-t border-[#D1D5DB] flex items-center justify-between text-xs text-slate-500 bg-slate-50">
                    <div>
                        Showing 1–{filteredStaff.length} of {totalElements} staff members
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => setActivePage(p => Math.max(1, p - 1))}
                            disabled={activePage <= 1}
                            className="px-2 py-0.5 border border-[#D1D5DB] rounded-[3px] bg-white text-xs disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                            &lt; Previous
                        </button>
                        <span className="px-2 text-xs font-semibold text-slate-800">
                            Page {activePage} of {totalPages}
                        </span>
                        <button
                            onClick={() => setActivePage(p => Math.min(totalPages, p + 1))}
                            disabled={activePage >= totalPages}
                            className="px-2 py-0.5 border border-[#D1D5DB] rounded-[3px] bg-white text-xs disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                            Next &gt;
                        </button>
                    </div>
                </div>
            </div>

            {/* MULTI-STEP ADD STAFF MEMBER MODAL (Centered Dialog) */}
            <AddMedicModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onStaffAdded={handleStaffAdded}
            />

            {/* EDIT STAFF MEMBER MODAL (Centered Dialog) */}
            <EditStaffModal
                isOpen={isEditModalOpen}
                staff={editingStaff}
                onClose={() => setIsEditModalOpen(false)}
                onStaffUpdated={handleStaffUpdated}
            />
        </div>
    );
}