'use client';

<<<<<<< Updated upstream
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
=======
import React, { useState, useMemo, useEffect, useCallback } from 'react';
>>>>>>> Stashed changes
import {
    Search, Plus, RefreshCw, AlertTriangle, ChevronLeft, ChevronRight,
    Edit2, Trash2, Send, UserX, UserCheck
} from 'lucide-react';
import { AddMedicModal, StaffMember } from '../addmedicformpage/AddMedicFormPage';
<<<<<<< Updated upstream
import { getStaffList, deactivateStaff } from '../../lib/api/staffApi';

const INITIAL_STAFF: StaffMember[] = [
    {
        name: 'Dr. Priya Shah',
        email: 'p.shah@medicore.org',
        id: 'DOC-2026-0042',
        role: 'Doctor',
        roleColor: 'bg-teal-50 text-teal-700 border border-teal-200/60',
        dept: 'Cardiology',
        subDept: 'Chief Resident',
        status: 'Active',
        statusColor: 'text-teal-700 bg-teal-50',
        statusDot: 'bg-teal-500',
        date: '14 Jan 2024',
        initials: 'PS'
    },
    {
        name: 'Dr. Rahul Sharma',
        email: 'r.sharma@medicore.org',
        id: 'DOC-2026-0089',
        role: 'Doctor',
        roleColor: 'bg-teal-50 text-teal-700 border border-teal-200/60',
        dept: 'General Medicine',
        subDept: 'Senior Physician',
        status: 'Active',
        statusColor: 'text-teal-700 bg-teal-50',
        statusDot: 'bg-teal-500',
        date: '22 Feb 2024',
        initials: 'RS'
    },
    {
        name: 'Sarah Jenkins, RN',
        email: 's.jenkins@medicore.org',
        id: 'NRS-2026-0115',
        role: 'Nurse',
        roleColor: 'bg-indigo-50 text-indigo-700 border border-indigo-200/60',
        dept: 'Emergency Care',
        subDept: 'Head Nurse / Triage Lead',
        status: 'Active',
        statusColor: 'text-teal-700 bg-teal-50',
        statusDot: 'bg-teal-500',
        date: '03 Mar 2024',
        initials: 'SJ'
    },
    {
        name: 'Dr. Ananya Desai',
        email: 'a.desai@medicore.org',
        id: 'DOC-2026-0156',
        role: 'Doctor',
        roleColor: 'bg-teal-50 text-teal-700 border border-teal-200/60',
        dept: 'Neurology',
        subDept: 'Senior Consultant',
        status: 'Active',
        statusColor: 'text-teal-700 bg-teal-50',
        statusDot: 'bg-teal-500',
        date: '18 Apr 2024',
        initials: 'AD'
    },
    {
        name: 'Vikram Joshi, MD',
        email: 'v.joshi@medicore.org',
        id: 'DOC-2026-0203',
        role: 'Doctor',
        roleColor: 'bg-teal-50 text-teal-700 border border-teal-200/60',
        dept: 'Orthopedics',
        subDept: 'Associate Specialist',
        status: 'Inactive',
        statusColor: 'text-slate-600 bg-slate-100',
        statusDot: 'bg-slate-400',
        date: '09 May 2024',
        initials: 'VJ'
    },
    {
        name: 'Elena Rostova',
        email: 'e.rostova@medicore.org',
        id: 'LAB-2026-0091',
        role: 'Pathologist',
        roleColor: 'bg-blue-50 text-blue-700 border border-blue-200/60',
        dept: 'Pathology & Diagnostics',
        subDept: 'Senior Pathologist',
        status: 'Active',
        statusColor: 'text-teal-700 bg-teal-50',
        statusDot: 'bg-teal-500',
        date: '30 Jun 2024',
        initials: 'ER'
    }
];
=======
import { EditStaffModal } from '../../components/admin/EditStaffModal';
import { getStaffList, deactivateStaff, deleteStaff, resendStaffCredentials } from '../../lib/api/staffApi';
>>>>>>> Stashed changes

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

    const roleStr = item.role || 'DOCTOR';
    const statusStr = item.status === 'INACTIVE' ? 'Inactive' : item.status === 'PENDING' ? 'Pending' : 'Active';

    const formattedDate = item.createdAt
        ? new Date(item.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        : '—';

    return {
        name: item.fullName || 'Unknown Staff',
        email: item.email || '',
<<<<<<< Updated upstream
        id: item.staffId || 'STF-0000',
=======
        id: item.staffId || (item.id ? `STF-${item.id}` : 'STF-0000'),
        dbId: item.id,
>>>>>>> Stashed changes
        role: roleDisplayMap[roleStr] || roleStr,
        roleColor: '',
        dept: item.department || 'General',
        subDept: item.designation || '',
        status: statusStr,
        date: formattedDate,
<<<<<<< Updated upstream
        initials: initials,
        avatarUrl: item.photoUrl || undefined
=======
        initials: (item.fullName || 'ST').slice(0, 2).toUpperCase(),
        avatarUrl: item.photoUrl || undefined,
        createdById: item.createdById,
        createdByName: item.createdByName,
        createdByEmail: item.createdByEmail
>>>>>>> Stashed changes
    };
}

export default function StaffDashboard() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    // STRICT ZERO-MOCK: initialized as empty array, populated strictly by API
    const [staffList, setStaffList] = useState<StaffMember[]>([]);
    const [totalElements, setTotalElements] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Filter & Search Controls
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedRole, setSelectedRole] = useState('All Roles');
    const [selectedDept, setSelectedDept] = useState('All Departments');
    const [selectedStatus, setSelectedStatus] = useState('All Statuses');
    const [activePage, setActivePage] = useState(1);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // Edit Modal State
    const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setActivePage(1);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const fetchStaffData = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const data = await getStaffList({
                role: selectedRole,
                department: selectedDept,
                status: selectedStatus,
                search: debouncedSearch,
                page: activePage - 1,
                size: 25
            });

            if (data && Array.isArray(data.content)) {
                const apiMembers = data.content.map(mapApiItemToStaffMember);
                setStaffList(apiMembers);
                setTotalElements(typeof data.totalElements === 'number' ? data.totalElements : apiMembers.length);
                setTotalPages(data.totalPages || 1);
            } else {
                setStaffList([]);
                setTotalElements(0);
                setTotalPages(1);
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to retrieve staff directory from database';
            setErrorMessage(msg);
            setStaffList([]);
            setTotalElements(0);
            setTotalPages(1);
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
        showToast(`Staff member "${newStaff.name}" added successfully.`);
        fetchStaffData();
    };

    const handleEdit = (staff: StaffMember) => {
        setEditingStaff(staff);
        showToast(`Editing "${staff.name}" — feature coming soon`);
    };

<<<<<<< Updated upstream
    const handleDelete = async (staff: StaffMember) => {
        if (!confirm(`Deactivate "${staff.name}"? This will mark them as inactive.`)) return;
        try {
            await deactivateStaff(staff.id);
            setStaffList(prev => prev.filter(s => s.id !== staff.id));
            setTotalElements(prev => Math.max(0, prev - 1));
            showToast(`"${staff.name}" has been deactivated.`);
        } catch (err: any) {
            showToast(`Failed to deactivate: ${err.message}`);
=======
    const handleStaffUpdated = (updated: StaffMember) => {
        showToast(`Staff member "${updated.name}" updated successfully.`);
        fetchStaffData();
    };

    const handleDeactivate = async (staff: StaffMember) => {
        const targetId = staff.dbId || staff.id;
        const confirmMsg = staff.status === 'Inactive'
            ? `Re-activate staff member "${staff.name}"?`
            : `Deactivate staff member "${staff.name}"? This revokes clinical workstation access.`;
        if (!window.confirm(confirmMsg)) return;

        try {
            await deactivateStaff(targetId);
            showToast(`Staff status updated for "${staff.name}".`);
            fetchStaffData();
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Action failed';
            alert(msg);
        }
    };

    const handleResendCredentials = async (staff: StaffMember) => {
        const targetId = staff.dbId || staff.id;
        if (!window.confirm(`Resend workstation credentials to ${staff.email}?`)) return;

        try {
            await resendStaffCredentials(targetId);
            showToast(`Credentials resent to ${staff.email}.`);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to resend credentials';
            alert(msg);
>>>>>>> Stashed changes
        }
    };

    const handleDelete = async (staff: StaffMember) => {
        const targetId = staff.dbId || staff.id;
        if (!window.confirm(`PERMANENT ACTION: Delete record for "${staff.name}" (${staff.id})?`)) return;

        try {
            await deleteStaff(targetId);
            showToast(`Record for "${staff.name}" deleted.`);
            fetchStaffData();
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to delete record';
            alert(msg);
        }
    };

    // Dynamic metrics calculated strictly from real API data
    const activeCount = useMemo(() => staffList.filter((s) => s.status === 'Active').length, [staffList]);
    const inactiveCount = useMemo(() => staffList.filter((s) => s.status === 'Inactive').length, [staffList]);
    const doctorCount = useMemo(() => staffList.filter((s) => s.role.toLowerCase().includes('doctor')).length, [staffList]);
    const nurseCount = useMemo(() => staffList.filter((s) => s.role.toLowerCase().includes('nurse')).length, [staffList]);

    // Real Data Visualization 1: Department Staff Allocation Breakdown
    const departmentStats = useMemo(() => {
        const map: Record<string, number> = {};
        staffList.forEach((s) => {
            const d = s.dept || 'General';
            map[d] = (map[d] || 0) + 1;
        });
        const total = staffList.length || 1;
        return Object.entries(map)
            .map(([dept, count]) => ({
                dept,
                count,
                pct: ((count / total) * 100).toFixed(1),
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);
    }, [staffList]);

<<<<<<< Updated upstream
    const handleResetFilters = () => {
        setSearchQuery('');
        setSelectedRole('All Roles');
        setSelectedDept('All Departments');
        setSelectedStatus('All Statuses');
        setActivePage(1);
        showToast('Filters reset to default');
    };

    const handleExport = () => {
        const json = JSON.stringify(staffList, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `medicore-staff-directory-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        showToast('Staff directory exported successfully');
    };
=======
    // Real Data Visualization 2: Role Composition Breakdown
    const roleStats = useMemo(() => {
        const map: Record<string, number> = {};
        staffList.forEach((s) => {
            const r = s.role || 'Staff';
            map[r] = (map[r] || 0) + 1;
        });
        const total = staffList.length || 1;
        return Object.entries(map)
            .map(([role, count]) => ({
                role,
                count,
                pct: ((count / total) * 100).toFixed(1),
            }))
            .sort((a, b) => b.count - a.count);
    }, [staffList]);
>>>>>>> Stashed changes

    return (
        <div className="space-y-3 font-sans text-[13px] text-[#111827]">
            {/* Toast Banner */}
            {toastMessage && (
                <div className="fixed top-12 right-4 z-50 p-2.5 bg-[#111827] text-white rounded-[3px] text-[12px] shadow-none flex items-center gap-2">
                    <span>{toastMessage}</span>
                </div>
            )}

<<<<<<< Updated upstream
            {/* MOBILE ONLY HEADER */}
            <header className="md:hidden flex items-center justify-between p-4 bg-[#0a0f1c] text-white shrink-0 border-b border-slate-800">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center font-bold text-white shadow-sm">
                        M
                    </div>
                    <h1 className="text-sm font-semibold tracking-wide">MediCore Admin</h1>
                </div>
                <button
                    onClick={() => setIsSidebarOpen(true)}
                    aria-label="Open navigation menu"
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                    <Menu size={22} />
                </button>
            </header>

            {/* MOBILE ONLY SIDEBAR OVERLAY */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/60 z-[60] md:hidden backdrop-blur-xs transition-opacity"
                    onClick={() => setIsSidebarOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* MOBILE ONLY SIDEBAR DRAWER (Hidden on Desktop) */}
            <aside
                className={`
                fixed inset-y-0 left-0 z-[70] w-[min(16rem,85vw)] bg-[#0a0f1c] text-slate-300 h-full overflow-y-auto flex flex-col
                transition-transform duration-300 ease-in-out md:hidden shadow-2xl
                ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            `}
                aria-hidden={!isSidebarOpen}
            >
                <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center font-bold text-white">
                            M
                        </div>
                        <h1 className="text-sm font-semibold tracking-wide text-white">MediCore</h1>
                    </div>
                    <button
                        onClick={() => setIsSidebarOpen(false)}
                        aria-label="Close navigation menu"
                        className="text-slate-400 hover:text-white p-1"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="px-4 pt-4 pb-2 text-[10px] font-bold text-slate-500 tracking-wider">
                    WORKSPACE
                </div>

                <nav className="px-3 space-y-1">
                    <SidebarNavItem icon={LayoutDashboard} label="Overview" />
                    <SidebarNavItem icon={UserPlus} label="Admissions" />
                    <SidebarNavItem icon={Users} label="Staff directory" active />
                    <SidebarNavItem icon={LineChart} label="Activity" />
                </nav>

                <div className="px-4 pt-6 pb-2 text-[10px] font-bold text-slate-500 tracking-wider">
                    SUPPORT
                </div>

                <nav className="px-3 space-y-1">
                    <SidebarNavItem icon={Bell} label="Notifications" />
                    <SidebarNavItem icon={HelpCircle} label="Help & Support" />
                </nav>

                <div className="flex-1" />

                <div className="p-3 border-t border-slate-800 space-y-1">
                    <SidebarNavItem icon={Settings} label="Settings" />
                    <button className="mt-2 w-full flex items-center gap-3 px-3 py-2.5 bg-slate-800/50 rounded-xl text-white border border-slate-700/50 hover:bg-slate-800 transition-colors cursor-pointer group">
                        <div className="w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center text-xs font-semibold shrink-0">EV</div>
                        <div className="text-xs min-w-0 flex-1 text-left">
                            <p className="font-semibold truncate">Dr. Eleanor Vance</p>
                            <p className="text-[11px] text-slate-400">Administrator</p>
                        </div>
                        <LogOut size={15} className="text-slate-500 group-hover:text-slate-300 transition-colors shrink-0" />
                    </button>
                </div>
            </aside>

            {/* SCROLLABLE PAGE BODY */}
            <div className="scroll-area flex-1 overflow-y-auto p-4 lg:p-8 space-y-6">

                {/* Page Title & Breadcrumb */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <span>ADMINISTRATION</span>
                            <span>&gt;</span>
                            <span className="text-teal-700">STAFF MANAGEMENT</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Manage Staff</h2>
                        <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                            Add, edit, and manage verified clinician identities, role clearance, and digital hospital badges.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            onClick={handleExport}
                            aria-label="Export staff directory"
                            className="px-3.5 py-2 border border-slate-200 bg-white text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs flex items-center gap-2 cursor-pointer"
                        >
                            <Download size={14} className="text-slate-500 shrink-0" />
                            <span className="hidden sm:inline">Export Directory</span>
                            <span className="sm:hidden">Export</span>
                        </button>

                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            aria-label="Add staff member"
                            className="px-3.5 py-2 bg-[#111827] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer active:scale-95"
                        >
                            <Plus size={15} strokeWidth={2.5} className="shrink-0" />
                            <span className="hidden sm:inline">Add Staff Member</span>
                            <span className="sm:hidden">Add Staff</span>
                        </button>
                    </div>
                </div>

                {/* KPI Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard title="TOTAL STAFF" value={totalElements.toString()} trend="+12 this quarter" trendStatus="good" icon={<Users size={18} className="text-teal-700" />} />
                    <StatCard title="ACTIVE TODAY" value="284" trend="94% on-duty operational rate" trendStatus="good" icon={<ClipboardCheck size={18} className="text-teal-700" />} />
                    <StatCard title="PENDING ACTIVATIONS" value="6" trend="Awaiting credential verification" trendStatus="warning" icon={<Clock size={18} className="text-amber-600" />} />
                    <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
                        <div className="flex justify-between items-start mb-2">
                            <h3 className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">BY ROLE BREAKDOWN</h3>
                            <div className="p-1.5 bg-purple-50 rounded-lg text-purple-600">
                                <PieChart size={18} />
                            </div>
                        </div>
                        <div>
                            <p className="text-base font-bold text-slate-900 leading-tight">142 Doctors / 126 Nurses</p>
                            <p className="text-[11px] text-slate-500 mt-1">48 Administrative • 32 Laboratory Techs</p>
                        </div>
                    </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="bg-white p-3 rounded-t-xl border border-slate-200 border-b-0 flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
                    <div className="relative w-full xl:w-72 shrink-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setActivePage(1); }}
                            placeholder="Search staff by name, email, ID..."
                            aria-label="Search staff"
                            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-600"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
                        <div className="relative flex-1 min-w-[9.5rem] sm:flex-none">
                            <select
                                value={selectedRole}
                                onChange={(e) => { setSelectedRole(e.target.value); setActivePage(1); }}
                                aria-label="Filter by role"
                                className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 pr-8 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer focus:outline-none"
                            >
                                <option value="All Roles">All Roles</option>
                                <option value="Doctor">Doctor</option>
                                <option value="Nurse">Nurse</option>
                                <option value="Pathologist">Pathologist</option>
                                <option value="Insurance Coord.">Insurance Coord.</option>
                                <option value="Administrative">Administrative</option>
                                <option value="Lab Technician">Lab Technician</option>
                            </select>
                            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>

                        <div className="relative flex-1 min-w-[9.5rem] sm:flex-none">
                            <select
                                value={selectedDept}
                                onChange={(e) => { setSelectedDept(e.target.value); setActivePage(1); }}
                                aria-label="Filter by department"
                                className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 pr-8 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer focus:outline-none"
                            >
                                <option value="All Departments">All Departments</option>
                                <option value="Cardiology">Cardiology</option>
                                <option value="General Medicine">General Medicine</option>
                                <option value="Emergency Care">Emergency Care</option>
                                <option value="Neurology">Neurology</option>
                                <option value="Orthopedics">Orthopedics</option>
                                <option value="Pathology">Pathology</option>
                            </select>
                            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>

                        <div className="relative flex-1 min-w-[8rem] sm:flex-none">
                            <select
                                value={selectedStatus}
                                onChange={(e) => { setSelectedStatus(e.target.value); setActivePage(1); }}
                                aria-label="Filter by status"
                                className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 pr-8 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer focus:outline-none"
                            >
                                <option value="All Statuses">All Statuses</option>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                            <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>

                        <button
                            onClick={handleResetFilters}
                            title="Reset filters"
                            aria-label="Reset filters"
                            className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                        >
                            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                        </button>

                        <button
                            title="Filter options"
                            aria-label="More filter options"
                            className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                        >
                            <Filter size={14} />
                        </button>
                    </div>
                </div>

                {/* Data Table */}
                <div className="bg-white border border-slate-200 rounded-b-xl shadow-2xs overflow-x-auto relative">
                    {isLoading && (
                        <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center">
                            <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-slate-200 shadow-sm">
                                <Loader2 size={14} className="animate-spin text-teal-600" />
                                <span className="text-xs font-medium text-slate-600">Loading staff…</span>
                            </div>
                        </div>
                    )}
                    <table className="w-full text-left border-collapse min-w-[820px]">
                        <thead className="sticky top-0 z-[5]">
                        <tr className="bg-slate-50/95 backdrop-blur-sm border-b border-slate-200 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            <th className="p-4 py-3">Staff Member</th>
                            <th className="p-4 py-3">Staff ID</th>
                            <th className="p-4 py-3">Role</th>
                            <th className="p-4 py-3">Department</th>
                            <th className="p-4 py-3">Status</th>
                            <th className="p-4 py-3">Date Added</th>
                            <th className="p-4 py-3 text-right">Actions</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredStaff.length > 0 ? (
                            filteredStaff.map((staff, idx) => (
                                <TableRow
                                    key={staff.id + '-' + idx}
                                    {...staff}
                                    isNew={staff.date === 'Just Now'}
                                    onEdit={() => handleEdit(staff)}
                                    onDelete={() => handleDelete(staff)}
                                />
                            ))
                        ) : (
                            <tr>
                                <td colSpan={7} className="p-10 text-center text-slate-400 text-xs">
                                    <Search size={22} className="mx-auto mb-2 text-slate-300" />
                                    No staff members match the selected filters.
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>

                    {/* Pagination Footer */}
                    <div className="p-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                        <div>Showing 1-{filteredStaff.length} of {totalElements} staff members</div>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setActivePage(p => Math.max(1, p - 1))}
                                disabled={activePage <= 1}
                                aria-label="Previous page"
                                className="px-2.5 py-1 hover:bg-slate-100 rounded text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                &lt; Previous
                            </button>
                            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(page => (
                                <button
                                    key={page}
                                    onClick={() => setActivePage(page)}
                                    aria-label={`Go to page ${page}`}
                                    aria-current={activePage === page ? 'page' : undefined}
                                    className={`w-7 h-7 flex items-center justify-center rounded-md font-semibold text-xs cursor-pointer ${
                                        activePage === page ? 'bg-[#111827] text-white' : 'hover:bg-slate-100 text-slate-700'
                                    }`}
                                >
                                    {page}
                                </button>
                            ))}
                            {totalPages > 5 && <span className="px-1 text-slate-400">...</span>}
                            <button
                                onClick={() => setActivePage(p => Math.min(totalPages, p + 1))}
                                disabled={activePage >= totalPages}
                                aria-label="Next page"
                                className="px-2.5 py-1 hover:bg-slate-100 rounded text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Next &gt;
                            </button>
                        </div>
                    </div>
=======
            {/* Title & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                <div>
                    <h2 className="text-[15px] font-bold text-[#111827] uppercase tracking-wide">
                        Hospital Staff Directory & Department Allocations
                    </h2>
                    <p className="text-[12px] text-[#6B7280]">
                        Administrative roster of credentialed physicians, registered nurses, and clinical operators
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchStaffData}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[3px] text-[12px] font-medium cursor-pointer"
                    >
                        <Plus size={14} /> Add Staff Member
                    </button>
>>>>>>> Stashed changes
                </div>
            </div>

            {/* Error Notification */}
            {errorMessage && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={15} />
                        <span>{errorMessage}</span>
                    </div>
                    <button onClick={fetchStaffData} className="font-semibold underline cursor-pointer">
                        Retry
                    </button>
                </div>
            )}

            {/* Real Data Metric Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Total Staff Records</span>
                    <span className="font-mono text-[18px] font-bold text-[#111827]">{totalElements.toLocaleString()}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Active on Page</span>
                    <span className="font-mono text-[18px] font-bold text-[#059669]">{activeCount}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Inactive / Suspended</span>
                    <span className={`font-mono text-[18px] font-bold ${inactiveCount > 0 ? 'text-[#DC2626]' : 'text-[#6B7280]'}`}>
                        {inactiveCount}
                    </span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Attending Doctors</span>
                    <span className="font-mono text-[18px] font-bold text-[#111827]">{doctorCount}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Registered Nurses</span>
                    <span className="font-mono text-[18px] font-bold text-[#111827]">{nurseCount}</span>
                </div>
            </div>

            {/* REAL-DATA VISUALIZATIONS: Department Allocations & Role Distribution */}
            {staffList.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {/* Department Allocation Meter */}
                    <div className="p-3.5 bg-white border border-[#D1D5DB] rounded-[3px] space-y-2.5">
                        <div className="border-b border-[#E5E7EB] pb-2 flex items-center justify-between">
                            <span className="font-bold text-[13px] text-[#111827]">
                                Departmental Staff Allocation (Real Sample)
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280]">
                                {departmentStats.length} clinical units
                            </span>
                        </div>
                        <div className="space-y-2">
                            {departmentStats.map((item, idx) => {
                                const colors = ['bg-[#2563EB]', 'bg-[#059669]', 'bg-[#7C3AED]', 'bg-[#D97706]', 'bg-[#0284C7]', 'bg-[#4B5563]'];
                                const color = colors[idx % colors.length];

                                return (
                                    <div key={item.dept} className="space-y-1">
                                        <div className="flex justify-between items-center text-[12px]">
                                            <span className="font-medium text-[#111827]">{item.dept}</span>
                                            <span className="font-mono text-[#4B5563]">
                                                <strong>{item.count}</strong> staff ({item.pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[1px] overflow-hidden">
                                            <div className={`h-full ${color}`} style={{ width: `${item.pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Role Composition Distribution */}
                    <div className="p-3.5 bg-white border border-[#D1D5DB] rounded-[3px] space-y-2.5">
                        <div className="border-b border-[#E5E7EB] pb-2 flex items-center justify-between">
                            <span className="font-bold text-[13px] text-[#111827]">
                                Clinical & Operational Role Composition
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280]">
                                {roleStats.length} roles mapped
                            </span>
                        </div>
                        <div className="space-y-2">
                            {roleStats.map((item, idx) => {
                                const colors = ['bg-[#2563EB]', 'bg-[#059669]', 'bg-[#7C3AED]', 'bg-[#D97706]', 'bg-[#4B5563]'];
                                const color = colors[idx % colors.length];

                                return (
                                    <div key={item.role} className="space-y-1">
                                        <div className="flex justify-between items-center text-[12px]">
                                            <span className="font-mono font-medium text-[#111827]">[{item.role}]</span>
                                            <span className="font-mono text-[#4B5563]">
                                                <strong>{item.count}</strong> ({item.pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[1px] overflow-hidden">
                                            <div className={`h-full ${color}`} style={{ width: `${item.pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Filter Toolbar */}
            <div className="p-2.5 bg-white border border-[#D1D5DB] rounded-[3px] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search name, Staff ID, email..."
                            className="pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#2563EB] w-60"
                        />
                    </div>

                    <select
                        value={selectedRole}
                        onChange={(e) => {
                            setSelectedRole(e.target.value);
                            setActivePage(1);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                    >
                        <option value="All Roles">All Roles</option>
                        <option value="Doctor">Doctor</option>
                        <option value="Nurse">Nurse</option>
                        <option value="Pathologist">Pathologist</option>
                        <option value="Insurance Coord.">Insurance Coord.</option>
                        <option value="Administrative">Administrative</option>
                        <option value="Lab Technician">Lab Technician</option>
                    </select>

                    <select
                        value={selectedDept}
                        onChange={(e) => {
                            setSelectedDept(e.target.value);
                            setActivePage(1);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                    >
                        <option value="All Departments">All Departments</option>
                        <option value="Cardiology">Cardiology</option>
                        <option value="Emergency Care">Emergency Care</option>
                        <option value="General Medicine">General Medicine</option>
                        <option value="Neurology">Neurology</option>
                        <option value="Orthopedics">Orthopedics</option>
                        <option value="Pathology & Diagnostics">Pathology & Diagnostics</option>
                        <option value="Pharmacy">Pharmacy</option>
                    </select>

                    <select
                        value={selectedStatus}
                        onChange={(e) => {
                            setSelectedStatus(e.target.value);
                            setActivePage(1);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                    >
                        <option value="All Statuses">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Pending">Pending</option>
                    </select>

                    <label className="flex items-center gap-1.5 text-[#374151] cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={createdByMeOnly}
                            onChange={(e) => {
                                setCreatedByMeOnly(e.target.checked);
                                setActivePage(1);
                            }}
                            className="rounded-[2px] border-[#D1D5DB] text-[#2563EB] focus:ring-0"
                        />
                        <span>Created by me</span>
                    </label>

                    {(selectedRole !== 'All Roles' || selectedDept !== 'All Departments' || selectedStatus !== 'All Statuses' || searchQuery || createdByMeOnly) && (
                        <button
                            onClick={() => {
                                setSelectedRole('All Roles');
                                setSelectedDept('All Departments');
                                setSelectedStatus('All Statuses');
                                setSearchQuery('');
                                setCreatedByMeOnly(false);
                                setActivePage(1);
                            }}
                            className="text-[#2563EB] hover:underline cursor-pointer"
                        >
                            Reset filters
                        </button>
                    )}
                </div>

                <div className="text-[#6B7280]">
                    Showing <span className="font-mono font-semibold text-[#111827]">{staffList.length}</span> of{' '}
                    <span className="font-mono font-semibold text-[#111827]">{totalElements}</span> registered staff
                </div>
            </div>

            {/* Dense Roster Table */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[12px]">
                        <thead>
                            <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                                <th className="px-3 py-2 w-[140px]">Staff ID</th>
                                <th className="px-3 py-2 w-[220px]">Full Name & Email</th>
                                <th className="px-3 py-2 w-[130px]">Role</th>
                                <th className="px-3 py-2 w-[180px]">Department</th>
                                <th className="px-3 py-2 w-[160px]">Designation</th>
                                <th className="px-3 py-2 w-[90px]">Status</th>
                                <th className="px-3 py-2 w-[110px]">Created</th>
                                <th className="px-3 py-2 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={8} className="px-3 py-8 text-center text-[#6B7280]">
                                        <RefreshCw size={16} className="animate-spin inline-block mr-2 text-[#2563EB]" />
                                        Loading real staff records from database...
                                    </td>
                                </tr>
                            ) : staffList.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-3 py-8 text-center text-[#6B7280]">
                                        No staff members match the selected filter criteria.
                                    </td>
                                </tr>
                            ) : (
                                staffList.map((staff) => {
                                    const isActive = staff.status === 'Active';

                                    return (
                                        <tr key={staff.id} className="hover:bg-[#F9FAFB] transition-colors">
                                            {/* Staff ID */}
                                            <td className="px-3 py-2 font-mono font-semibold text-[#111827]">
                                                {staff.id}
                                            </td>

                                            {/* Name & Email */}
                                            <td className="px-3 py-2">
                                                <div className="font-semibold text-[#111827]">{staff.name}</div>
                                                <div className="text-[11px] font-mono text-[#6B7280]">{staff.email}</div>
                                            </td>

                                            {/* Role */}
                                            <td className="px-3 py-2 font-medium text-[#374151]">
                                                [{staff.role}]
                                            </td>

                                            {/* Department */}
                                            <td className="px-3 py-2 text-[#374151]">
                                                {staff.dept}
                                            </td>

                                            {/* Designation */}
                                            <td className="px-3 py-2 text-[#4B5563]">
                                                {staff.subDept || '—'}
                                            </td>

                                            {/* Status */}
                                            <td className="px-3 py-2">
                                                <span
                                                    className={`font-mono text-[11px] font-bold ${
                                                        isActive ? 'text-[#059669]' : 'text-[#DC2626]'
                                                    }`}
                                                >
                                                    [{staff.status.toUpperCase()}]
                                                </span>
                                            </td>

                                            {/* Date */}
                                            <td className="px-3 py-2 font-mono text-[#6B7280]">
                                                {staff.date}
                                            </td>

                                            {/* Actions */}
                                            <td className="px-3 py-2 text-right space-x-2">
                                                <button
                                                    onClick={() => handleEdit(staff)}
                                                    className="text-[#2563EB] hover:underline font-medium cursor-pointer"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => handleResendCredentials(staff)}
                                                    className="text-[#4B5563] hover:underline cursor-pointer"
                                                    title="Resend login credentials"
                                                >
                                                    Credentials
                                                </button>
                                                <button
                                                    onClick={() => handleDeactivate(staff)}
                                                    className={`${
                                                        isActive ? 'text-[#DC2626]' : 'text-[#059669]'
                                                    } hover:underline cursor-pointer`}
                                                >
                                                    {isActive ? 'Deactivate' : 'Activate'}
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(staff)}
                                                    className="text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                                                    title="Delete permanently"
                                                >
                                                    <Trash2 size={13} className="inline-block" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="px-3 py-2 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center justify-between text-[12px] text-[#6B7280]">
                        <div>
                            Page <span className="font-mono font-semibold text-[#111827]">{activePage}</span> of{' '}
                            <span className="font-mono font-semibold text-[#111827]">{totalPages}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={() => setActivePage((prev) => Math.max(prev - 1, 1))}
                                disabled={activePage <= 1 || isLoading}
                                className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                            >
                                <ChevronLeft size={13} /> Prev
                            </button>
                            <button
                                onClick={() => setActivePage((prev) => Math.min(prev + 1, totalPages))}
                                disabled={activePage >= totalPages || isLoading}
                                className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                            >
                                Next <ChevronRight size={13} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Modals */}
            <AddMedicModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onStaffAdded={handleStaffAdded}
            />
<<<<<<< Updated upstream
        </div>
    );
}

/* =========================================
   HELPER COMPONENTS
   ========================================= */

function SidebarNavItem({ icon: Icon, label, active = false }: { icon: any; label: string; active?: boolean }) {
    return (
        <a
            href="#"
            aria-current={active ? 'page' : undefined}
            className={`group relative flex items-center gap-3 pl-3 pr-3 py-2 rounded-lg transition-colors ${
                active
                    ? 'bg-slate-800 text-white font-medium shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
        >
            {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-teal-400" />
            )}
            <span
                className={`flex items-center justify-center w-7 h-7 rounded-md shrink-0 transition-colors ${
                    active ? 'bg-teal-500/15 text-teal-400' : 'text-slate-400 group-hover:text-white'
                }`}
            >
                <Icon size={16} />
            </span>
            <span className="text-sm truncate">{label}</span>
        </a>
    );
}

function StatCard({ title, value, trend, icon, trendStatus = 'good' }: any) {
    return (
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <div className="flex justify-between items-start mb-2">
                <h3 className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">{title}</h3>
                <div className="p-1.5 bg-teal-50/70 rounded-lg">{icon}</div>
            </div>
            <div>
                <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
                <div className="flex items-center gap-1.5 mt-1">
                    {trendStatus === 'good' && <div className="w-1.5 h-1.5 rounded-full bg-teal-500"></div>}
                    {trendStatus === 'warning' && <div className="w-1.5 h-1.5 rounded-full bg-amber-500"></div>}
                    <p className="text-[11px] text-slate-500">{trend}</p>
                </div>
            </div>
        </div>
    );
}

function TableRow({
                      name, email, id, role, roleColor, dept, subDept, status, date, initials, avatarUrl, isNew = false, onEdit, onDelete
                  }: any) {
    const isInactive = status === 'Inactive';
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menuOpen) return;
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [menuOpen]);

    return (
        <tr className={`hover:bg-slate-50/80 transition-colors group ${isNew ? 'bg-teal-50/40' : ''}`}>
            <td className="p-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-slate-200 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 overflow-hidden shrink-0">
                        {avatarUrl ? <img src={avatarUrl} alt={name} className="w-full h-full object-cover" /> : initials}
                    </div>
                    <div>
                        <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-slate-900">{name}</p>
                            {isNew && <span className="text-[9px] bg-teal-100 text-teal-800 font-bold px-1.5 py-0.5 rounded">NEW</span>}
                        </div>
                        <p className="text-[11px] text-slate-400">{email}</p>
                    </div>
                </div>
            </td>
            <td className="p-4 font-mono text-[11px] text-slate-600 font-medium">{id}</td>
            <td className="p-4">
                <span className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${roleColor}`}>{role}</span>
            </td>
            <td className="p-4">
                <p className="font-semibold text-slate-900">{dept}</p>
                <p className="text-[11px] text-slate-400">{subDept}</p>
            </td>
            <td className="p-4">
                <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${isInactive ? 'bg-slate-400' : 'bg-teal-500'}`} />
                    <span className={`text-xs font-medium ${isInactive ? 'text-slate-600' : 'text-teal-700'}`}>{status}</span>
                </div>
            </td>
            <td className="p-4 text-slate-500 text-xs">{date}</td>
            <td className="p-4 text-right">
                <div className="relative inline-block" ref={menuRef}>
                    <button
                        onClick={() => setMenuOpen(o => !o)}
                        aria-label={`More actions for ${name}`}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md hover:bg-slate-100 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                    >
                        <MoreVertical size={16} />
                    </button>

                    {menuOpen && (
                        <div
                            role="menu"
                            className="absolute right-0 top-full mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                        >
                            <button
                                role="menuitem"
                                onClick={() => { setMenuOpen(false); onEdit?.(); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                            >
                                <Edit2 size={13} /> Edit Details
                            </button>
                            <div className="mx-3 border-t border-slate-100" />
                            <button
                                role="menuitem"
                                onClick={() => { setMenuOpen(false); onDelete?.(); }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                                <Trash2 size={13} /> Deactivate
                            </button>
                        </div>
                    )}
                </div>
            </td>
        </tr>
    );
=======

            <EditStaffModal
                isOpen={isEditModalOpen}
                staff={editingStaff}
                onClose={() => {
                    setIsEditModalOpen(false);
                    setEditingStaff(null);
                }}
                onStaffUpdated={handleStaffUpdated}
            />
        </div>
    );
>>>>>>> Stashed changes
}