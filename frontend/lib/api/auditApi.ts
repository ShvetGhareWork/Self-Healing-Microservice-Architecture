const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

function getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('token');
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
    }
    return headers;
}

export interface AdminAuditLogDto {
    id: number;
    eventType: string;
    identifier: string | null;
    userId: number | null;
    roles: string | null;
    status: string | null;
    details: string | null;
    timestamp: string;
}

export interface PageResponse<T> {
    content: T[];
    totalElements: number;
    totalPages: number;
    size: number;
    number: number;
    empty: boolean;
}

export async function getAdminAuditLogs(page = 0, size = 20): Promise<PageResponse<AdminAuditLogDto>> {
    const response = await fetch(`${API_BASE_URL}/admin/staff/audit-logs?page=${page}&size=${size}`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || errData.message || 'Failed to fetch admin audit logs');
    }

    return response.json();
}
