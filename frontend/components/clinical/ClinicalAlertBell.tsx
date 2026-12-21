"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

export interface ClinicalAlertEvent {
  alertId: string;
  alertType: "CRITICAL_LAB_RESULT" | "STAT_ORDER_DISPATCHED" | string;
  severity: "CRITICAL" | "STAT" | string;
  encounterId: string;
  entryId: string;
  patientId: number | null;
  title: string;
  summary: string;
  triggeredByStaffId: string;
  triggeredByRole: string;
  targetRoles: string[];
  createdAt: string;
  acknowledged: boolean;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

function formatAlertTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function ClinicalAlertBell() {
  const [alerts, setAlerts] = useState<ClinicalAlertEvent[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [activeToast, setActiveToast] = useState<ClinicalAlertEvent | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = useMemo(
    () => alerts.filter((a) => !a.acknowledged).length,
    [alerts]
  );

  const fetchRecent = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/clinical/v1/alerts/recent`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data: ClinicalAlertEvent[] = await res.json();
        setAlerts(data);
      }
    } catch {
      // Ignore transient network errors; SSE reconnect handles recovery
    }
  }, []);

  const acknowledgeAlert = useCallback(async (alertId: string) => {
    const token = getStoredToken();
    if (!token) return;
    setAlerts((prev) =>
      prev.map((a) => (a.alertId === alertId ? { ...a, acknowledged: true } : a))
    );
    setActiveToast((prev) => (prev?.alertId === alertId ? null : prev));
    try {
      await fetch(`${API_BASE}/clinical/v1/alerts/${alertId}/acknowledge`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Best-effort acknowledgement
    }
  }, []);

  useEffect(() => {
    fetchRecent();

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const connectStream = async () => {
      const token = getStoredToken();
      if (!token || cancelled) return;

      controller = new AbortController();
      try {
        const response = await fetch(`${API_BASE}/clinical/v1/alerts/stream`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "text/event-stream",
          },
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`SSE HTTP ${response.status}`);
        }

        setConnected(true);
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(":")) continue;
            let eventName = "message";
            const dataLines: string[] = [];

            for (const line of frame.split("\n")) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
              }
            }

            if (dataLines.length === 0) continue;
            const rawData = dataLines.join("\n");

            try {
              const parsed = JSON.parse(rawData);
              if (eventName === "clinical_alert") {
                const incoming = parsed as ClinicalAlertEvent;
                setAlerts((prev) => {
                  if (prev.some((a) => a.alertId === incoming.alertId)) return prev;
                  return [incoming, ...prev].slice(0, 50);
                });
                setActiveToast(incoming);
              } else if (eventName === "alert_acknowledged" && parsed?.alertId) {
                setAlerts((prev) =>
                  prev.map((a) =>
                    a.alertId === parsed.alertId ? { ...a, acknowledged: true } : a
                  )
                );
                setActiveToast((prev) =>
                  prev?.alertId === parsed.alertId ? null : prev
                );
              }
            } catch {
              // Ignore non-JSON heartbeat/connect payloads
            }
          }
        }
      } catch {
        // Reconnect on network drop or abort
      } finally {
        setConnected(false);
        if (!cancelled) {
          reconnectTimer = setTimeout(connectStream, 5000);
        }
      }
    };

    connectStream();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (controller) controller.abort();
    };
  }, [fetchRecent]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          title={
            connected
              ? "Live Critical & STAT Alert Stream Connected"
              : "Reconnecting to Alert Stream..."
          }
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[2px] border text-[11px] font-medium cursor-pointer transition-colors ${
            unreadCount > 0
              ? "bg-red-50 border-red-300 text-red-800 hover:bg-red-100"
              : "bg-[#F9FAFB] border-[#D1D5DB] text-slate-700 hover:bg-slate-100"
          }`}
        >
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full ${
              connected ? "bg-emerald-500" : "bg-amber-400"
            }`}
          />
          <span>Alerts</span>
          {unreadCount > 0 && (
            <span className="font-mono text-[10px] font-bold px-1 py-0.2 rounded-[2px] bg-red-600 text-white">
              {unreadCount}
            </span>
          )}
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-1.5 w-[360px] max-w-[92vw] bg-white border border-[#D1D5DB] rounded-[3px] shadow-lg z-50 text-xs">
            <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
              <span className="font-semibold text-slate-800 uppercase tracking-wide text-[11px]">
                Critical &amp; STAT Alerts
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {connected ? "SSE LIVE" : "RECONNECTING"}
              </span>
            </div>

            <div className="max-h-[320px] overflow-y-auto divide-y divide-[#E5E7EB]">
              {alerts.length === 0 ? (
                <div className="px-3 py-6 text-center text-slate-500">
                  No critical lab or STAT alerts recorded.
                </div>
              ) : (
                alerts.map((alert) => {
                  const isCritical = alert.severity === "CRITICAL";
                  return (
                    <div
                      key={alert.alertId}
                      className={`px-3 py-2.5 ${
                        alert.acknowledged ? "bg-white opacity-70" : isCritical ? "bg-red-50/50" : "bg-amber-50/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border ${
                            isCritical
                              ? "bg-red-100 text-red-800 border-red-300"
                              : "bg-amber-100 text-amber-900 border-amber-300"
                          }`}
                        >
                          {alert.severity}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {formatAlertTime(alert.createdAt)}
                        </span>
                      </div>

                      <div className="font-semibold text-slate-900 leading-snug">
                        {alert.title}
                      </div>
                      <p className="text-slate-600 text-[11px] mt-0.5 leading-snug">
                        {alert.summary}
                      </p>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500">
                          {alert.patientId != null && (
                            <span>PT-{alert.patientId}</span>
                          )}
                          <span>by {alert.triggeredByStaffId}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {alert.patientId != null && (
                            <Link
                              href={`/terminal/workspace/${alert.patientId}/orders`}
                              onClick={() => setIsOpen(false)}
                              className="text-[#1D4ED8] hover:underline font-medium text-[11px]"
                            >
                              Open Chart
                            </Link>
                          )}
                          {!alert.acknowledged && (
                            <button
                              type="button"
                              onClick={() => acknowledgeAlert(alert.alertId)}
                              className="px-1.5 py-0.5 rounded-[2px] border border-[#D1D5DB] bg-white hover:bg-slate-100 text-slate-700 font-medium text-[10px] cursor-pointer"
                            >
                              Acknowledge
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Real-time floating toast for incoming CRITICAL / STAT alerts */}
      {activeToast && !activeToast.acknowledged && (
        <div
          role="alert"
          className={`fixed bottom-4 right-4 z-50 w-[380px] max-w-[92vw] bg-white border-l-4 rounded-[3px] shadow-xl p-3 text-xs ${
            activeToast.severity === "CRITICAL"
              ? "border-red-600 border border-[#D1D5DB]"
              : "border-amber-500 border border-[#D1D5DB]"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] ${
                  activeToast.severity === "CRITICAL"
                    ? "bg-red-600 text-white"
                    : "bg-amber-500 text-white"
                }`}
              >
                {activeToast.severity} ALERT
              </span>
              {activeToast.patientId != null && (
                <span className="font-mono text-[11px] text-slate-600">
                  PT-{activeToast.patientId}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              className="text-slate-400 hover:text-slate-700 bg-transparent border-none p-0 cursor-pointer font-bold"
              aria-label="Dismiss alert toast"
            >
              ✕
            </button>
          </div>
          <div className="font-semibold text-slate-900 mt-1.5">
            {activeToast.title}
          </div>
          <p className="text-slate-600 text-[11px] mt-0.5 line-clamp-2">
            {activeToast.summary}
          </p>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            {activeToast.patientId != null && (
              <Link
                href={`/terminal/workspace/${activeToast.patientId}/orders`}
                onClick={() => setActiveToast(null)}
                className="px-2 py-1 rounded-[2px] bg-[#1D4ED8] text-white font-medium text-[11px] hover:bg-blue-700"
              >
                Review Patient
              </Link>
            )}
            <button
              type="button"
              onClick={() => acknowledgeAlert(activeToast.alertId)}
              className="px-2 py-1 rounded-[2px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-slate-700 font-medium text-[11px] cursor-pointer"
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}
    </>
  );
}
