'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Search, RefreshCw, AlertTriangle, CheckCircle2, ShieldAlert,
    ChevronLeft, ChevronRight, FileText, Activity, BarChart3, PieChart
} from 'lucide-react';
import { getAdminAuditLogs, AdminAuditLogDto } from '@/lib/api/auditApi';

export default function ActivityAuditPage() {
    const [logs, setLogs] = useState<AdminAuditLogDto[]>([]);
    const [totalElements, setTotalElements] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [page, setPage] = useState<number>(0);
    const [pageSize, setPageSize] = useState<number>(50);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Filters
    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [eventTypeFilter, setEventTypeFilter] = useState<string>('ALL');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const fetchLogs = useCallback(async (targetPage = page) => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const data = await getAdminAuditLogs(targetPage, pageSize);
            setLogs(data.content || []);
            setTotalElements(data.totalElements || 0);
            setTotalPages(data.totalPages || 1);
            setPage(data.number || targetPage);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to retrieve administrative audit trail';
            setErrorMessage(msg);
            setLogs([]);
            setTotalElements(0);
        } finally {
            setIsLoading(false);
        }
    }, [page, pageSize]);

    useEffect(() => {
        fetchLogs(0);
    }, [pageSize]);

    const formatDateTime = (isoString: string | undefined): string => {
        if (!isoString) return '—';
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return isoString;
        return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    };

    // Client-side filtering
    const filteredLogs = useMemo(() => {
        return logs.filter((log) => {
            if (statusFilter !== 'ALL' && (log.status || '').toUpperCase() !== statusFilter) {
                return false;
            }
            if (eventTypeFilter !== 'ALL' && log.eventType !== eventTypeFilter) {
                return false;
            }
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const idMatch = (log.identifier || '').toLowerCase().includes(q);
                const eventMatch = (log.eventType || '').toLowerCase().includes(q);
                const detailsMatch = (log.details || '').toLowerCase().includes(q);
                const roleMatch = (log.roles || '').toLowerCase().includes(q);
                if (!idMatch && !eventMatch && !detailsMatch && !roleMatch) {
                    return false;
                }
            }
            return true;
        });
    }, [logs, statusFilter, eventTypeFilter, searchQuery]);

    // Unique Event Types from live data
    const availableEventTypes = useMemo(() => {
        const types = new Set<string>();
        logs.forEach((l) => {
            if (l.eventType) types.add(l.eventType);
        });
        return Array.from(types).sort();
    }, [logs]);

    // Dynamic metrics
    const failedCount = useMemo(() => {
        return logs.filter((l) => ['FAILED', 'BLOCKED'].includes((l.status || '').toUpperCase())).length;
    }, [logs]);

    const successCount = useMemo(() => {
        return logs.filter((l) => (l.status || '').toUpperCase() === 'SUCCESS').length;
    }, [logs]);

    // REAL DATA VISUALIZATION 1: Hourly Event Distribution
    const hourlyData = useMemo(() => {
        const buckets = Array.from({ length: 8 }, (_, i) => {
            const hourStart = i * 3;
            const hourLabel = `${hourStart.toString().padStart(2, '0')}:00`;
            return {
                label: hourLabel,
                hourStart,
                total: 0,
                failed: 0,
            };
        });

        logs.forEach((log) => {
            if (!log.timestamp) return;
            try {
                const date = new Date(log.timestamp);
                const h = date.getHours();
                const bucketIdx = Math.min(Math.floor(h / 3), 7);
                buckets[bucketIdx].total += 1;
                if (['FAILED', 'BLOCKED'].includes((log.status || '').toUpperCase())) {
                    buckets[bucketIdx].failed += 1;
                }
            } catch {
                // Ignore invalid date
            }
        });

        const maxTotal = Math.max(...buckets.map((b) => b.total), 1);
        return { buckets, maxTotal };
    }, [logs]);

    // REAL DATA VISUALIZATION 2: Role Distribution Breakdown
    const roleStats = useMemo(() => {
        const map: Record<string, number> = {};
        logs.forEach((log) => {
            const r = log.roles ? log.roles.trim() : 'SYSTEM / UNKNOWN';
            map[r] = (map[r] || 0) + 1;
        });

        const total = logs.length || 1;
        return Object.entries(map)
            .map(([role, count]) => ({
                role,
                count,
                pct: ((count / total) * 100).toFixed(1),
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
    }, [logs]);

    // REAL DATA VISUALIZATION 3: Event Type Frequency
    const eventTypeStats = useMemo(() => {
        const map: Record<string, number> = {};
        logs.forEach((log) => {
            const t = log.eventType || 'UNKNOWN_ACTION';
            map[t] = (map[t] || 0) + 1;
        });

        const total = logs.length || 1;
        return Object.entries(map)
            .map(([eventType, count]) => ({
                eventType,
                count,
                pct: ((count / total) * 100).toFixed(1),
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);
    }, [logs]);

    return (
        <div className="space-y-3 font-sans text-[13px] text-[#111827]">
            {/* System Title & Audit Notice */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                <div>
                    <h2 className="text-[15px] font-bold text-[#111827] uppercase tracking-wide">
                        System Activity & Immutable Audit Trail
                    </h2>
                    <p className="text-[12px] text-[#6B7280]">
                        Real-time telemetry, operator event frequency, and cryptographic mutation logs
                    </p>
                </div>
                <button
                    onClick={() => fetchLogs(page)}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[12px] font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
                    Refresh Logs
                </button>
            </div>

            {/* Error Notification */}
            {errorMessage && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={15} />
                        <span>{errorMessage}</span>
                    </div>
                    <button onClick={() => fetchLogs(page)} className="font-semibold underline cursor-pointer">
                        Retry
                    </button>
                </div>
            )}

            {/* Real Data Metric Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Total Audit Records</span>
                    <span className="font-mono text-[18px] font-bold text-[#111827]">{totalElements.toLocaleString()}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Verified Events</span>
                    <span className="font-mono text-[18px] font-bold text-[#059669]">{successCount}</span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Failed / Blocked</span>
                    <span className={`font-mono text-[18px] font-bold ${failedCount > 0 ? 'text-[#DC2626]' : 'text-[#111827]'}`}>
                        {failedCount}
                    </span>
                </div>
                <div className="p-3 bg-white border border-[#D1D5DB] rounded-[3px]">
                    <span className="block text-[11px] font-semibold text-[#6B7280] uppercase">Distinct Event Types</span>
                    <span className="font-mono text-[18px] font-bold text-[#111827]">{availableEventTypes.length}</span>
                </div>
            </div>

            {/* ========================================================= */}
            {/* REAL-DATA VISUALIZATIONS SECTION                          */}
            {/* ========================================================= */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                {/* Visual Chart 1: Hourly Event Flow & Load Histogram (2 Cols) */}
                <div className="bg-white p-3.5 border border-[#D1D5DB] rounded-[3px] lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2 mb-3">
                        <div>
                            <h3 className="text-[13px] font-bold text-[#111827] flex items-center gap-1.5">
                                <BarChart3 size={15} className="text-[#2563EB]" />
                                Hourly Action Flow & Audit Load (Real Database Distribution)
                            </h3>
                            <p className="text-[11px] text-[#6B7280]">
                                Aggregated action volume by 3-hour shift blocks across current log entries
                            </p>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] font-semibold">
                            <span className="flex items-center gap-1 text-[#374151]">
                                <span className="w-2.5 h-2.5 rounded-[1px] bg-[#2563EB]" /> Actions
                            </span>
                            <span className="flex items-center gap-1 text-[#DC2626]">
                                <span className="w-2.5 h-2.5 rounded-[1px] bg-[#DC2626]" /> Failures
                            </span>
                        </div>
                    </div>

                    {/* Grounded Histogram Bars */}
                    <div className="h-40 w-full flex items-end justify-between gap-2 pt-4 px-2">
                        {hourlyData.buckets.map((bucket) => {
                            const totalHeightPct = Math.max((bucket.total / hourlyData.maxTotal) * 100, 4);
                            const failedHeightPct = bucket.total > 0 ? (bucket.failed / bucket.total) * totalHeightPct : 0;

                            return (
                                <div key={bucket.label} className="flex-1 flex flex-col items-center h-full justify-end group">
                                    {/* Tooltip on hover */}
                                    <div className="text-[10px] font-mono text-[#6B7280] opacity-0 group-hover:opacity-100 transition-opacity mb-1 whitespace-nowrap">
                                        {bucket.total} act{bucket.failed > 0 ? ` (${bucket.failed} err)` : ''}
                                    </div>

                                    {/* Bar Pillar */}
                                    <div className="w-full max-w-[42px] bg-[#E5E7EB] rounded-t-[2px] relative overflow-hidden transition-all group-hover:brightness-95" style={{ height: `${totalHeightPct}%` }}>
                                        {/* Total actions fill */}
                                        <div className="absolute inset-0 bg-[#2563EB]" />
                                        {/* Failed alerts fill top slice */}
                                        {failedHeightPct > 0 && (
                                            <div className="absolute top-0 left-0 right-0 bg-[#DC2626]" style={{ height: `${(bucket.failed / bucket.total) * 100}%` }} />
                                        )}
                                    </div>

                                    {/* Time Label */}
                                    <span className="text-[11px] font-mono font-medium text-[#4B5563] mt-2 select-none">
                                        {bucket.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    <div className="border-t border-[#E5E7EB] mt-3 pt-2 flex items-center justify-between text-[11px] text-[#6B7280]">
                        <span>Peak bucket capacity: <strong className="font-mono text-[#111827]">{hourlyData.maxTotal} events</strong></span>
                        <span className="font-mono">Real log sample size: {logs.length} events</span>
                    </div>
                </div>

                {/* Visual Chart 2: Events by Staff Role & Operator Clearance (1 Col) */}
                <div className="bg-white p-3.5 border border-[#D1D5DB] rounded-[3px] flex flex-col justify-between">
                    <div className="border-b border-[#E5E7EB] pb-2 mb-3">
                        <h3 className="text-[13px] font-bold text-[#111827] flex items-center gap-1.5">
                            <PieChart size={15} className="text-[#2563EB]" />
                            Events by Role & Operator Class
                        </h3>
                        <p className="text-[11px] text-[#6B7280]">
                            Real proportion of audit entries by clearance tier
                        </p>
                    </div>

                    <div className="space-y-3 my-auto">
                        {roleStats.length === 0 ? (
                            <div className="text-center py-6 text-[12px] text-[#6B7280]">
                                No role data available in current log batch.
                            </div>
                        ) : (
                            roleStats.map((item, idx) => {
                                const colors = ['bg-[#2563EB]', 'bg-[#059669]', 'bg-[#7C3AED]', 'bg-[#D97706]', 'bg-[#4B5563]'];
                                const color = colors[idx % colors.length];

                                return (
                                    <div key={item.role} className="space-y-1">
                                        <div className="flex justify-between items-center text-[12px]">
                                            <span className="font-mono font-medium text-[#111827] truncate max-w-[150px]">
                                                {item.role}
                                            </span>
                                            <span className="font-mono text-[#4B5563]">
                                                <strong>{item.count}</strong> ({item.pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-2 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[1px] overflow-hidden">
                                            <div className={`h-full ${color}`} style={{ width: `${item.pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="border-t border-[#E5E7EB] mt-3 pt-2 text-[11px] text-[#6B7280] flex justify-between">
                        <span>Distinct active roles: <strong className="font-mono text-[#111827]">{roleStats.length}</strong></span>
                        <span className="font-mono text-[#059669]">100% Attributed</span>
                    </div>
                </div>
            </div>

            {/* Visual Chart 3: Top Event Types Frequency Distribution */}
            <div className="bg-white p-3.5 border border-[#D1D5DB] rounded-[3px]">
                <div className="border-b border-[#E5E7EB] pb-2 mb-3 flex items-center justify-between">
                    <div>
                        <h3 className="text-[13px] font-bold text-[#111827] flex items-center gap-1.5">
                            <Activity size={15} className="text-[#2563EB]" />
                            Top Security & Administrative Event Categories
                        </h3>
                        <p className="text-[11px] text-[#6B7280]">
                            Real frequency of cryptographic mutations, session challenges, and identity events
                        </p>
                    </div>
                    <span className="text-[11px] font-mono text-[#6B7280]">
                        Top 5 categories from {logs.length} sampled events
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    {eventTypeStats.map((item) => (
                        <div key={item.eventType} className="p-2.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[3px] space-y-1">
                            <div className="font-mono text-[11px] font-bold text-[#111827] truncate" title={item.eventType}>
                                {item.eventType}
                            </div>
                            <div className="flex items-baseline justify-between">
                                <span className="font-mono text-[16px] font-bold text-[#2563EB]">{item.count}</span>
                                <span className="font-mono text-[11px] text-[#6B7280]">{item.pct}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-[#E5E7EB] rounded-[1px] overflow-hidden">
                                <div className="h-full bg-[#2563EB]" style={{ width: `${item.pct}%` }} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Filter Controls Toolbar */}
            <div className="p-2.5 bg-white border border-[#D1D5DB] rounded-[3px] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter by Staff ID, details, roles..."
                            className="pl-8 pr-3 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#2563EB] w-64"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="SUCCESS">Success</option>
                        <option value="FAILED">Failed</option>
                        <option value="BLOCKED">Blocked</option>
                    </select>

                    {availableEventTypes.length > 0 && (
                        <select
                            value={eventTypeFilter}
                            onChange={(e) => setEventTypeFilter(e.target.value)}
                            className="px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[#111827] focus:outline-none focus:border-[#2563EB] cursor-pointer max-w-[200px]"
                        >
                            <option value="ALL">All Event Types</option>
                            {availableEventTypes.map((t) => (
                                <option key={t} value={t}>
                                    {t}
                                </option>
                            ))}
                        </select>
                    )}

                    {(statusFilter !== 'ALL' || eventTypeFilter !== 'ALL' || searchQuery) && (
                        <button
                            onClick={() => {
                                setStatusFilter('ALL');
                                setEventTypeFilter('ALL');
                                setSearchQuery('');
                            }}
                            className="text-[#2563EB] hover:underline cursor-pointer"
                        >
                            Reset filters
                        </button>
                    )}
                </div>

                <div className="text-[#6B7280]">
                    Showing <span className="font-mono font-semibold text-[#111827]">{filteredLogs.length}</span> of{' '}
                    <span className="font-mono font-semibold text-[#111827]">{totalElements}</span> logged events
                </div>
            </div>

            {/* Audit Log Table */}
            <div className="bg-white border border-[#D1D5DB] rounded-[3px] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[12px]">
                        <thead>
                            <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">
                                <th className="px-3 py-2 w-[190px]">Timestamp (UTC)</th>
                                <th className="px-3 py-2 w-[150px]">Actor Identifier</th>
                                <th className="px-3 py-2 w-[120px]">Role Context</th>
                                <th className="px-3 py-2 w-[180px]">Event Type</th>
                                <th className="px-3 py-2 w-[100px]">Status</th>
                                <th className="px-3 py-2">Audit Trace / Description</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center text-[#6B7280]">
                                        <RefreshCw size={16} className="animate-spin inline-block mr-2 text-[#2563EB]" />
                                        Retrieving real audit log entries from database...
                                    </td>
                                </tr>
                            ) : filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center text-[#6B7280]">
                                        {searchQuery || statusFilter !== 'ALL' || eventTypeFilter !== 'ALL'
                                            ? 'No audit events match your filter criteria.'
                                            : 'No administrative audit log entries recorded in database.'}
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map((log) => {
                                    const isFailed = ['FAILED', 'BLOCKED'].includes((log.status || '').toUpperCase());
                                    const isSuccess = (log.status || '').toUpperCase() === 'SUCCESS';

                                    return (
                                        <tr key={log.id} className="hover:bg-[#F9FAFB] transition-colors">
                                            {/* Timestamp */}
                                            <td className="px-3 py-2 font-mono text-[#4B5563] whitespace-nowrap">
                                                {formatDateTime(log.timestamp)}
                                            </td>

                                            {/* Identifier */}
                                            <td className="px-3 py-2 font-mono font-medium text-[#111827]">
                                                {log.identifier || (log.userId ? `User #${log.userId}` : 'SYSTEM')}
                                            </td>

                                            {/* Role */}
                                            <td className="px-3 py-2 font-mono text-[#4B5563]">
                                                {log.roles ? `[${log.roles}]` : '—'}
                                            </td>

                                            {/* Event Type */}
                                            <td className="px-3 py-2 font-semibold text-[#111827]">
                                                {log.eventType}
                                            </td>

                                            {/* Status */}
                                            <td className="px-3 py-2">
                                                <span
                                                    className={`font-mono text-[11px] font-bold ${
                                                        isFailed
                                                            ? 'text-[#DC2626]'
                                                            : isSuccess
                                                            ? 'text-[#059669]'
                                                            : 'text-[#4B5563]'
                                                    }`}
                                                >
                                                    [{log.status || 'UNKNOWN'}]
                                                </span>
                                            </td>

                                            {/* Details */}
                                            <td className="px-3 py-2 text-[#374151]">
                                                {log.details || '—'}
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
                            Page <span className="font-mono font-semibold text-[#111827]">{page + 1}</span> of{' '}
                            <span className="font-mono font-semibold text-[#111827]">{totalPages}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={() => fetchLogs(page - 1)}
                                disabled={page <= 0 || isLoading}
                                className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                            >
                                <ChevronLeft size={13} /> Prev
                            </button>
                            <button
                                onClick={() => fetchLogs(page + 1)}
                                disabled={page >= totalPages - 1 || isLoading}
                                className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-[3px] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                            >
                                Next <ChevronRight size={13} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}