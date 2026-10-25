"use client";

import React, { useMemo, useState } from "react";
import { ClinicalEntryDto } from "@/lib/api/clinicalApi";
import { parseEntryContent } from "./ClinicalTextFormatter";

export interface VitalsDataPoint {
  entryId: string;
  timestamp: number;
  timeLabel: string;
  dateLabel: string;
  systolic?: number;
  diastolic?: number;
  heartRate?: number;
  spo2?: number;
  temperature?: number;
  respiratoryRate?: number;
  authorStaffId?: string;
}

interface VitalsTrendChartProps {
  timelineEntries: ClinicalEntryDto[];
  variant?: "full" | "compact";
}

export function extractVitalsHistory(entries: ClinicalEntryDto[]): VitalsDataPoint[] {
  const points: VitalsDataPoint[] = [];

  entries.forEach((entry) => {
    if (entry.type !== "VITALS") return;

    const content = parseEntryContent(entry.content);
    const d = new Date(entry.recordedAt || Date.now());
    const timestamp = isNaN(d.getTime()) ? Date.now() : d.getTime();
    const timeLabel = isNaN(d.getTime())
      ? "N/A"
      : d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
    const dateLabel = isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

    let sys: number | undefined;
    let dia: number | undefined;
    let hr: number | undefined;
    let ox: number | undefined;
    let temp: number | undefined;
    let rr: number | undefined;

    // 1. Direct fields
    if (content.systolic !== undefined && content.systolic !== null) sys = Number(content.systolic);
    if (content.diastolic !== undefined && content.diastolic !== null) dia = Number(content.diastolic);
    if (content.heartRate !== undefined && content.heartRate !== null) hr = Number(content.heartRate);
    if (content.pulse !== undefined && content.pulse !== null && hr === undefined) hr = Number(content.pulse);
    if (content.spo2 !== undefined && content.spo2 !== null) ox = Number(content.spo2);
    if (content.spO2 !== undefined && content.spO2 !== null && ox === undefined) ox = Number(content.spO2);
    if (content.temperature !== undefined && content.temperature !== null) temp = Number(content.temperature);
    if (content.respiratoryRate !== undefined && content.respiratoryRate !== null) rr = Number(content.respiratoryRate);
    if (content.respRate !== undefined && content.respRate !== null && rr === undefined) rr = Number(content.respRate);

    // 2. Measurements array if present
    if (Array.isArray(content.measurements)) {
      content.measurements.forEach((m: any) => {
        const t = String(m?.measurementType || "").toUpperCase();
        const val = Number(m?.numericValue);
        if (isNaN(val)) return;

        if (t.includes("SYSTOLIC")) sys = val;
        else if (t.includes("DIASTOLIC")) dia = val;
        else if (t.includes("HEART") || t.includes("PULSE")) hr = val;
        else if (t.includes("SPO2") || t.includes("OXYGEN")) ox = val;
        else if (t.includes("TEMP")) temp = val;
        else if (t.includes("RESP")) rr = val;
      });
    }

    if (
      sys !== undefined ||
      dia !== undefined ||
      hr !== undefined ||
      ox !== undefined ||
      temp !== undefined ||
      rr !== undefined
    ) {
      points.push({
        entryId: entry.entryId,
        timestamp,
        timeLabel,
        dateLabel,
        systolic: isNaN(sys as number) ? undefined : sys,
        diastolic: isNaN(dia as number) ? undefined : dia,
        heartRate: isNaN(hr as number) ? undefined : hr,
        spo2: isNaN(ox as number) ? undefined : ox,
        temperature: isNaN(temp as number) ? undefined : temp,
        respiratoryRate: isNaN(rr as number) ? undefined : rr,
        authorStaffId: entry.author?.staffId,
      });
    }
  });

  // Sort ascending (chronological left to right)
  return points.sort((a, b) => a.timestamp - b.timestamp);
}

export default function VitalsTrendChart({
  timelineEntries,
  variant = "full",
}: VitalsTrendChartProps) {
  const dataPoints = useMemo(() => extractVitalsHistory(timelineEntries), [timelineEntries]);
  const [activeParam, setActiveParam] = useState<
    "ALL" | "HEART_RATE" | "BLOOD_PRESSURE" | "SPO2" | "TEMP" | "RESP"
  >("ALL");

  // Summary statistics for each vital
  const stats = useMemo(() => {
    const calc = (vals: number[]) => {
      if (vals.length === 0) return null;
      const sum = vals.reduce((a, b) => a + b, 0);
      return {
        latest: vals[vals.length - 1],
        min: Math.min(...vals),
        max: Math.max(...vals),
        avg: Math.round(sum / vals.length),
      };
    };

    const hrVals = dataPoints.map((p) => p.heartRate).filter((v): v is number => v !== undefined);
    const sysVals = dataPoints.map((p) => p.systolic).filter((v): v is number => v !== undefined);
    const diaVals = dataPoints.map((p) => p.diastolic).filter((v): v is number => v !== undefined);
    const oxVals = dataPoints.map((p) => p.spo2).filter((v): v is number => v !== undefined);
    const tempVals = dataPoints.map((p) => p.temperature).filter((v): v is number => v !== undefined);
    const rrVals = dataPoints.map((p) => p.respiratoryRate).filter((v): v is number => v !== undefined);

    return {
      hr: calc(hrVals),
      sys: calc(sysVals),
      dia: calc(diaVals),
      ox: calc(oxVals),
      temp: tempVals.length ? {
        latest: tempVals[tempVals.length - 1],
        min: Math.min(...tempVals),
        max: Math.max(...tempVals),
        avg: +(tempVals.reduce((a, b) => a + b, 0) / tempVals.length).toFixed(1),
      } : null,
      rr: calc(rrVals),
    };
  }, [dataPoints]);

  if (dataPoints.length === 0) {
    return (
      <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 text-[13px] space-y-3">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2">
          <div>
            <h3 className="font-semibold text-[13px] text-[#111827]">
              Bedside Physiological Telemetry & Trend Graph
            </h3>
            <p className="text-[12px] text-[#6B7280]">
              Continuous multi-parameter trends (Heart Rate, Blood Pressure, SpO2, Temperature, Resp Rate).
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#6B7280] border border-[#D1D5DB] px-2 py-0.5 rounded-[3px] bg-[#F9FAFB]">
            0 Observations Recorded
          </span>
        </div>

        <div className="py-6 px-4 bg-[#F9FAFB] border border-dashed border-[#D1D5DB] rounded-[3px] text-center space-y-2">
          <p className="text-[13px] font-medium text-[#374151]">
            No vitals measurements logged in current visit timeline yet.
          </p>
          <p className="text-[12px] text-[#6B7280] max-w-md mx-auto">
            Use the Bedside Vitals input form below to record temperature, pulse, blood pressure, or pulse oximetry. All recorded values will instantly plot here as continuous real-data trend curves with physiological reference ranges.
          </p>
        </div>

        {/* Standard Clinical Parameter Reference Guide */}
        <div className="pt-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563] mb-1.5">
            Hospital Physiological Reference Ranges
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[12px]">
            <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-white">
              <span className="text-[#6B7280] block text-[11px]">Heart Rate</span>
              <strong className="text-[#111827] font-mono">60 - 100</strong> bpm
            </div>
            <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-white">
              <span className="text-[#6B7280] block text-[11px]">Blood Pressure</span>
              <strong className="text-[#111827] font-mono">90-120 / 60-80</strong> mmHg
            </div>
            <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-white">
              <span className="text-[#6B7280] block text-[11px]">Oxygen (SpO2)</span>
              <strong className="text-[#111827] font-mono">95 - 100</strong> %
            </div>
            <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-white">
              <span className="text-[#6B7280] block text-[11px]">Temperature</span>
              <strong className="text-[#111827] font-mono">36.5 - 37.5</strong> °C
            </div>
            <div className="p-2 border border-[#E5E7EB] rounded-[3px] bg-white">
              <span className="text-[#6B7280] block text-[11px]">Resp Rate</span>
              <strong className="text-[#111827] font-mono">12 - 20</strong> /min
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Chart Dimensions
  const width = 800;
  const height = variant === "compact" ? 180 : 220;
  const paddingLeft = 50;
  const paddingRight = 30;
  const paddingTop = 20;
  const paddingBottom = 40;

  const chartW = width - paddingLeft - paddingRight;
  const chartH = height - paddingTop - paddingBottom;

  // Single or multiple points X coordinates
  const getX = (idx: number) => {
    if (dataPoints.length === 1) return paddingLeft + chartW / 2;
    return paddingLeft + (idx / (dataPoints.length - 1)) * chartW;
  };

  // Helper to build SVG paths for a given property and min/max scale
  const renderLine = (
    accessor: (p: VitalsDataPoint) => number | undefined,
    minY: number,
    maxY: number,
    color: string,
    strokeWidth: number = 2
  ) => {
    const validCoords: Array<{ x: number; y: number; val: number; idx: number }> = [];

    dataPoints.forEach((p, idx) => {
      const v = accessor(p);
      if (v !== undefined) {
        const clamped = Math.max(minY, Math.min(maxY, v));
        const normalizedY = (clamped - minY) / (maxY - minY);
        const y = paddingTop + (1 - normalizedY) * chartH;
        validCoords.push({ x: getX(idx), y, val: v, idx });
      }
    });

    if (validCoords.length === 0) return null;

    const pathString = validCoords
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");

    return (
      <g>
        {validCoords.length > 1 && (
          <path
            d={pathString}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {validCoords.map((pt) => (
          <g key={pt.idx}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={3.5}
              fill="#FFFFFF"
              stroke={color}
              strokeWidth={2}
            />
            <text
              x={pt.x}
              y={pt.y - 7}
              textAnchor="middle"
              className="text-[10px] font-mono font-semibold"
              fill={color}
            >
              {pt.val}
            </text>
          </g>
        ))}
      </g>
    );
  };

  return (
    <div className="bg-white border border-[#D1D5DB] rounded-[3px] p-4 text-[13px] space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-[13px] text-[#111827]">
              Bedside Physiological Telemetry & Trend Graphs
            </h3>
            <span className="font-mono text-[11px] bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] px-2 py-0.5 rounded-[3px]">
              {dataPoints.length} Live {dataPoints.length === 1 ? "Sample" : "Samples"}
            </span>
          </div>
          <p className="text-[12px] text-[#6B7280]">
            Time-sequenced clinical vital signs plotted across encounter timeline.
          </p>
        </div>

        {/* Parameter filter buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-[12px]">
          {[
            { id: "ALL", label: "Multi-Trace" },
            { id: "HEART_RATE", label: "Pulse" },
            { id: "BLOOD_PRESSURE", label: "BP (Sys/Dia)" },
            { id: "SPO2", label: "SpO2" },
            { id: "TEMP", label: "Temperature" },
            { id: "RESP", label: "Resp Rate" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveParam(tab.id as typeof activeParam)}
              className={`px-2 py-0.5 rounded-[3px] border transition-colors cursor-pointer text-[11px] font-medium ${
                activeParam === tab.id
                  ? "bg-[#2563EB] border-[#2563EB] text-white"
                  : "bg-white border-[#D1D5DB] text-[#4B5563] hover:text-[#111827] hover:bg-[#F9FAFB]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Numerical Telemetry Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[12px]">
        {/* Pulse */}
        <div
          onClick={() => setActiveParam("HEART_RATE")}
          className={`p-2 border rounded-[3px] cursor-pointer transition-colors ${
            activeParam === "HEART_RATE" ? "border-[#2563EB] bg-[#EFF6FF]" : "border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280] text-[11px] font-medium">Heart Rate</span>
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
          </div>
          <div className="text-[15px] font-bold text-[#111827] font-mono mt-0.5">
            {stats.hr?.latest ?? "--"}{" "}
            <span className="text-[11px] font-normal text-[#6B7280]">bpm</span>
          </div>
          <div className="text-[10px] text-[#4B5563] font-mono mt-0.5">
            Ref: 60-100 {stats.hr ? `• Avg: ${stats.hr.avg}` : ""}
          </div>
        </div>

        {/* BP */}
        <div
          onClick={() => setActiveParam("BLOOD_PRESSURE")}
          className={`p-2 border rounded-[3px] cursor-pointer transition-colors ${
            activeParam === "BLOOD_PRESSURE" ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280] text-[11px] font-medium">Blood Pressure</span>
            <div className="flex gap-1">
              <span className="w-2 h-2 rounded-full bg-[#DC2626]" title="Systolic" />
              <span className="w-2 h-2 rounded-full bg-[#0D9488]" title="Diastolic" />
            </div>
          </div>
          <div className="text-[15px] font-bold text-[#111827] font-mono mt-0.5">
            {stats.sys?.latest ?? "--"}/{stats.dia?.latest ?? "--"}{" "}
            <span className="text-[11px] font-normal text-[#6B7280]">mmHg</span>
          </div>
          <div className="text-[10px] text-[#4B5563] font-mono mt-0.5">
            Ref: &lt;120/80
          </div>
        </div>

        {/* SpO2 */}
        <div
          onClick={() => setActiveParam("SPO2")}
          className={`p-2 border rounded-[3px] cursor-pointer transition-colors ${
            activeParam === "SPO2" ? "border-[#059669] bg-[#F0FDF4]" : "border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280] text-[11px] font-medium">SpO2 Oxygen</span>
            <span className="w-2 h-2 rounded-full bg-[#059669]" />
          </div>
          <div className="text-[15px] font-bold text-[#111827] font-mono mt-0.5">
            {stats.ox?.latest ?? "--"}{" "}
            <span className="text-[11px] font-normal text-[#6B7280]">%</span>
          </div>
          <div className="text-[10px] text-[#4B5563] font-mono mt-0.5">
            Ref: 95-100% {stats.ox ? `• Min: ${stats.ox.min}%` : ""}
          </div>
        </div>

        {/* Temp */}
        <div
          onClick={() => setActiveParam("TEMP")}
          className={`p-2 border rounded-[3px] cursor-pointer transition-colors ${
            activeParam === "TEMP" ? "border-[#D97706] bg-[#FFFBEB]" : "border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280] text-[11px] font-medium">Temperature</span>
            <span className="w-2 h-2 rounded-full bg-[#D97706]" />
          </div>
          <div className="text-[15px] font-bold text-[#111827] font-mono mt-0.5">
            {stats.temp?.latest ?? "--"}{" "}
            <span className="text-[11px] font-normal text-[#6B7280]">°C</span>
          </div>
          <div className="text-[10px] text-[#4B5563] font-mono mt-0.5">
            Ref: 36.5-37.5°C
          </div>
        </div>

        {/* Resp Rate */}
        <div
          onClick={() => setActiveParam("RESP")}
          className={`p-2 border rounded-[3px] cursor-pointer transition-colors ${
            activeParam === "RESP" ? "border-[#7C3AED] bg-[#FAF5FF]" : "border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280] text-[11px] font-medium">Resp Rate</span>
            <span className="w-2 h-2 rounded-full bg-[#7C3AED]" />
          </div>
          <div className="text-[15px] font-bold text-[#111827] font-mono mt-0.5">
            {stats.rr?.latest ?? "--"}{" "}
            <span className="text-[11px] font-normal text-[#6B7280]">/min</span>
          </div>
          <div className="text-[10px] text-[#4B5563] font-mono mt-0.5">
            Ref: 12-20 /min
          </div>
        </div>
      </div>

      {/* SVG Trend Chart Canvas */}
      <div className="border border-[#E5E7EB] rounded-[3px] bg-[#FFFFFF] p-2 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[600px] select-none"
        >
          {/* Grid lines and Y axis */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
            const y = paddingTop + pct * chartH;
            return (
              <g key={i}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="#F3F4F6"
                  strokeWidth={1}
                />
              </g>
            );
          })}

          {/* Active Parameter Plots */}
          {activeParam === "ALL" && (
            <>
              {/* Normalize common clinical canvas: 40 to 180 scale */}
              {/* Shaded Normal Heart Rate Band (60-100) */}
              {(() => {
                const y100 = paddingTop + (1 - (100 - 40) / (180 - 40)) * chartH;
                const y60 = paddingTop + (1 - (60 - 40) / (180 - 40)) * chartH;
                return (
                  <rect
                    x={paddingLeft}
                    y={y100}
                    width={chartW}
                    height={y60 - y100}
                    fill="#F8FAFC"
                    opacity={0.8}
                  />
                );
              })()}

              {renderLine((p) => p.heartRate, 40, 180, "#2563EB", 2)}
              {renderLine((p) => p.systolic, 40, 180, "#DC2626", 2)}
              {renderLine((p) => p.diastolic, 40, 180, "#0D9488", 1.5)}

              {/* Y Axis Labels for 40-180 scale */}
              <text x={paddingLeft - 8} y={paddingTop + 10} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">180</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH * 0.5} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">110</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">40</text>
            </>
          )}

          {activeParam === "HEART_RATE" && (
            <>
              {/* Normal HR range (60 - 100 bpm) band */}
              {(() => {
                const y100 = paddingTop + (1 - (100 - 40) / (160 - 40)) * chartH;
                const y60 = paddingTop + (1 - (60 - 40) / (160 - 40)) * chartH;
                return (
                  <rect
                    x={paddingLeft}
                    y={y100}
                    width={chartW}
                    height={y60 - y100}
                    fill="#EFF6FF"
                    opacity={0.6}
                  />
                );
              })()}
              {renderLine((p) => p.heartRate, 40, 160, "#2563EB", 2.5)}
              <text x={paddingLeft - 8} y={paddingTop + 10} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">160</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH * 0.5} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">100</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">40</text>
            </>
          )}

          {activeParam === "BLOOD_PRESSURE" && (
            <>
              {renderLine((p) => p.systolic, 40, 200, "#DC2626", 2)}
              {renderLine((p) => p.diastolic, 40, 200, "#0D9488", 2)}
              <text x={paddingLeft - 8} y={paddingTop + 10} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">200</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH * 0.5} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">120</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">40</text>
            </>
          )}

          {activeParam === "SPO2" && (
            <>
              {/* Critical warning threshold <92% in red */}
              {(() => {
                const y92 = paddingTop + (1 - (92 - 80) / (100 - 80)) * chartH;
                return (
                  <line
                    x1={paddingLeft}
                    y1={y92}
                    x2={width - paddingRight}
                    y2={y92}
                    stroke="#DC2626"
                    strokeDasharray="4 2"
                    strokeWidth={1}
                  />
                );
              })()}
              {renderLine((p) => p.spo2, 80, 100, "#059669", 2.5)}
              <text x={paddingLeft - 8} y={paddingTop + 10} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">100%</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH * 0.5} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">90%</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">80%</text>
            </>
          )}

          {activeParam === "TEMP" && (
            <>
              {/* Normal temp range 36.5 - 37.5 */}
              {renderLine((p) => p.temperature, 35, 41, "#D97706", 2.5)}
              <text x={paddingLeft - 8} y={paddingTop + 10} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">41°C</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH * 0.5} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">38°C</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">35°C</text>
            </>
          )}

          {activeParam === "RESP" && (
            <>
              {renderLine((p) => p.respiratoryRate, 8, 36, "#7C3AED", 2.5)}
              <text x={paddingLeft - 8} y={paddingTop + 10} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">36</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH * 0.5} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">22</text>
              <text x={paddingLeft - 8} y={paddingTop + chartH} textAnchor="end" className="text-[10px] font-mono" fill="#6B7280">8</text>
            </>
          )}

          {/* X Axis Timestamps */}
          {dataPoints.map((p, idx) => {
            const x = getX(idx);
            return (
              <g key={p.entryId}>
                <line
                  x1={x}
                  y1={height - paddingBottom}
                  x2={x}
                  y2={height - paddingBottom + 5}
                  stroke="#9CA3AF"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={height - paddingBottom + 16}
                  textAnchor="middle"
                  className="text-[10px] font-mono font-medium"
                  fill="#374151"
                >
                  {p.timeLabel}
                </text>
                {p.dateLabel && (
                  <text
                    x={x}
                    y={height - paddingBottom + 27}
                    textAnchor="middle"
                    className="text-[9px] font-mono"
                    fill="#9CA3AF"
                  >
                    {p.dateLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chart Legend */}
      <div className="flex flex-wrap items-center justify-between text-[11px] text-[#4B5563] pt-1 border-t border-[#F3F4F6]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#2563EB]" /> Pulse (Heart Rate)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#DC2626]" /> BP Systolic
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#0D9488]" /> BP Diastolic
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#059669]" /> SpO2 Oxygen
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#D97706]" /> Temperature
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#7C3AED]" /> Respiratory Rate
          </span>
        </div>
        <div className="text-[10px] text-[#6B7280]">
          Solid lines = Observed bedside entries • Shaded band = Clinical reference target
        </div>
      </div>
    </div>
  );
}
