import React from "react";
import { ehrTokens } from "@/lib/ehrTokens";

/**
 * Safely parses clinical entry content from object, JSON string, or raw text.
 */
export function parseEntryContent(content: unknown): Record<string, any> {
  if (typeof content === "object" && content !== null) {
    return content as Record<string, any>;
  }
  if (typeof content === "string") {
    try {
      const parsed = JSON.parse(content);
      if (typeof parsed === "object" && parsed !== null) {
        return parsed;
      }
    } catch {
      // not json
    }
    return { text: content };
  }
  return {};
}

/**
 * Formats clinical text: clean plain text with bold emphasis and red alert color for critical terms.
 * NO colored chips, NO badge bubbles, NO glowing borders.
 */
export function highlightClinicalTerms(text: string): React.ReactNode {
  if (!text || typeof text !== "string") return null;

  // Check if string starts with "Category:" like "Cardiovascular: S1/S2 present"
  const colonMatch = text.match(/^([A-Za-z0-9\s/\\-]{2,25}:)\s*(.*)$/);
  let prefix: string | null = null;
  let remainingText = text;

  if (colonMatch) {
    prefix = colonMatch[1];
    remainingText = colonMatch[2];
  }

  const IMPORTANT_TERMS_REGEX =
    /\b(STAT|URGENT|ROUTINE|EMERGENT|CRITICAL|STEMI|NSTEMI|ACS|ST-Elevation|ST-segment|Troponin|ECG|EKG|HTN|HLD|DM|CAD|COPD|PNA|PE|CVA|TIA|PCI|CABG|Acute|Chronic|Severe|Normal|Abnormal|Elevated|Depressed|Tachycardic|Bradycardic|Hypotensive|Hypertensive|Diaphoresis|Diaphoretic|Dyspnea|Ischemia|Infarction|Allergy|Allergies|Contraindicated|PO|IV|PRN|BID|TID|QID)\b/gi;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = IMPORTANT_TERMS_REGEX.exec(remainingText)) !== null) {
    if (match.index > lastIndex) {
      parts.push(remainingText.substring(lastIndex, match.index));
    }
    const word = match[0];
    const upper = word.toUpperCase();

    if (["STAT", "URGENT", "CRITICAL", "EMERGENT", "SEVERE"].includes(upper)) {
      // Alert red text for urgent conditions (no chip/background)
      parts.push(
        <strong key={match.index} className="font-bold text-[#DC2626]">
          {word}
        </strong>
      );
    } else if (
      [
        "STEMI",
        "NSTEMI",
        "ACS",
        "ST-ELEVATION",
        "ST-SEGMENT",
        "TROPONIN",
        "ECG",
        "EKG",
        "INFARCTION",
        "ISCHEMIA",
        "HTN",
        "HLD",
        "DM",
        "CAD",
        "COPD",
        "PNA",
        "PE",
        "PCI",
        "CABG",
      ].includes(upper)
    ) {
      // Plain bold emphasis for core clinical terms
      parts.push(
        <strong key={match.index} className="font-bold text-slate-900">
          {word}
        </strong>
      );
    } else {
      parts.push(
        <strong key={match.index} className="font-semibold text-slate-900">
          {word}
        </strong>
      );
    }
    lastIndex = match.index + word.length;
  }

  if (lastIndex < remainingText.length) {
    parts.push(remainingText.substring(lastIndex));
  }

  return (
    <>
      {prefix && (
        <strong className="font-bold text-slate-900 mr-1.5">
          {prefix}
        </strong>
      )}
      {parts}
    </>
  );
}

/**
 * Breaks clinical text into separate pointwise items if list patterns, newlines,
 * numbered sequences, bullets, or semicolon delimiters are detected.
 */
export function extractPointwiseList(text: string): { isList: boolean; items: string[] } {
  if (!text || typeof text !== "string") return { isList: false, items: [] };
  const trimmed = text.trim();
  if (!trimmed) return { isList: false, items: [] };

  // 1. Explicit newlines
  if (trimmed.includes("\n")) {
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim().replace(/^[-•*]\s*/, "").replace(/^\d+[\.\)]\s*/, ""))
      .filter((l) => l.length > 0);
    if (lines.length > 1) {
      return { isList: true, items: lines };
    }
  }

  // 2. Inline numbered items: "1. ... 2. ... " or "1) ... 2) ... "
  const numMatches = [...trimmed.matchAll(/(?:^|\s+)(\d+[\.\)])\s+/g)];
  if (numMatches.length >= 2) {
    const parts = trimmed
      .split(/(?:^|\s+)\d+[\.\)]\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  // 3. Bullet characters: "•" or "-" or "*"
  if (trimmed.includes("•")) {
    const parts = trimmed.split("•").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  // 4. Semicolon-separated clinical items
  if (trimmed.includes(";")) {
    const parts = trimmed.split(";").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  return { isList: false, items: [trimmed] };
}

/**
 * Plain pointwise text renderer with standard bullet or numbering.
 */
export function ClinicalFormattedText({
  text,
  ordered = false,
}: {
  text: string;
  ordered?: boolean;
}) {
  const { isList, items } = extractPointwiseList(text);

  if (!isList) {
    return (
      <div className="text-[13px] text-slate-800 leading-normal">
        {highlightClinicalTerms(text)}
      </div>
    );
  }

  return (
    <ul className="space-y-1 my-1">
      {items.map((item, idx) => (
        <li key={idx} className="flex items-start gap-1.5 text-[13px] text-slate-800 leading-normal">
          <span className="text-slate-500 font-mono text-xs select-none shrink-0">
            {ordered ? `${idx + 1}.` : "•"}
          </span>
          <span className="flex-1">{highlightClinicalTerms(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Formatted section row with simple bold title and thin rule.
 * No colored badges, no shadow, no pill bubbles.
 */
export function ClinicalSectionRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
  badgeColor?: string; // Kept for backwards compatibility
}) {
  return (
    <div className="py-1">
      <div className="font-bold text-[12px] text-slate-900 uppercase tracking-tight mb-0.5">
        {label}
      </div>
      <div className="text-[13px] text-slate-800 leading-normal">{children}</div>
    </div>
  );
}

function formatCamelCase(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .trim()
    .replace(/^./, (str) => str.toUpperCase());
}

/**
 * Universal Clinical Entry Renderer: Formats any clinical entry (FINDINGS, DIAGNOSIS,
 * DIFFERENTIAL, TREATMENT_PLAN, FOLLOW_UP, VITALS, PRESCRIPTION, etc.) into clean human-readable EHR text.
 * Never dumps raw JSON strings.
 */
export function ClinicalEntryContentRenderer({
  type,
  content: rawContent,
}: {
  type: string;
  content: unknown;
}) {
  const content = parseEntryContent(rawContent);

  // 1. Physical Examination & Clinical Findings
  if (type === "FINDINGS" || content.clinicalFindings || content.examinationNotes) {
    const text = content.clinicalFindings || content.examinationNotes || content.findings || content.text;
    return (
      <div className="space-y-1">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Physical Examination & Findings</div>
        <ClinicalFormattedText text={String(text || "")} />
      </div>
    );
  }

  // 2. Primary Clinical Diagnosis
  if (type === "DIAGNOSIS" || content.diagnosis) {
    const diag = typeof content.diagnosis === "object" ? content.diagnosis.diagnosis : content.diagnosis;
    const reasoning = content.clinicalReasoning || content.reasoning;
    return (
      <div className="space-y-1">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Primary Diagnosis</div>
        <div className="font-semibold text-slate-900">{highlightClinicalTerms(String(diag || ""))}</div>
        {reasoning && (
          <div className="text-xs text-slate-700">
            <span className="font-semibold text-slate-800">Reasoning: </span>
            {highlightClinicalTerms(String(reasoning))}
          </div>
        )}
        {content.icd10Code && (
          <div className="text-[11px] font-mono text-slate-500">ICD-10: {content.icd10Code}</div>
        )}
      </div>
    );
  }

  // 3. Differential Diagnosis
  if (type === "DIFFERENTIAL" || content.diagnoses) {
    const diagnoses = Array.isArray(content.diagnoses) ? content.diagnoses : [content.diagnoses].filter(Boolean);
    const reasoning = content.reasoning || content.clinicalReasoning;
    return (
      <div className="space-y-1">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Differential Diagnoses</div>
        {diagnoses.length > 0 && (
          <ul className="space-y-0.5 list-disc list-inside text-xs text-slate-800">
            {diagnoses.map((d: any, i: number) => (
              <li key={i}>{highlightClinicalTerms(String(d))}</li>
            ))}
          </ul>
        )}
        {reasoning && (
          <div className="text-xs text-slate-700 mt-1">
            <span className="font-semibold text-slate-800">Clinical Evaluation: </span>
            {highlightClinicalTerms(String(reasoning))}
          </div>
        )}
      </div>
    );
  }

  // 4. Treatment Plan
  if (type === "TREATMENT_PLAN" || content.plan) {
    const plan = typeof content.plan === "object" ? content.plan.plan : (content.plan || content.treatmentPlan || content.text);
    return (
      <div className="space-y-1">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Treatment & Management Plan</div>
        <ClinicalFormattedText text={String(plan || "")} />
        {content.instructions && (
          <div className="text-xs text-slate-700 mt-1">
            <span className="font-semibold text-slate-800">Nursing / Care Instructions: </span>
            {highlightClinicalTerms(String(content.instructions))}
          </div>
        )}
      </div>
    );
  }

  // 5. Follow-Up
  if (type === "FOLLOW_UP" || content.interval || content.followUpDate) {
    return (
      <div className="space-y-1 text-xs">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Follow-Up & Post-Care</div>
        {content.interval && (
          <div>
            <span className="font-semibold text-slate-800">Interval: </span>
            <span>{content.interval}</span>
          </div>
        )}
        {content.instructions && (
          <div>
            <span className="font-semibold text-slate-800">Instructions: </span>
            <span>{highlightClinicalTerms(String(content.instructions))}</span>
          </div>
        )}
        {content.precautions && (
          <div className="text-[#DC2626]">
            <span className="font-semibold">Precautions: </span>
            <span>{String(content.precautions)}</span>
          </div>
        )}
      </div>
    );
  }

  // 6. Bedside Vitals
  if (type === "VITALS" || content.systolic || content.heartRate) {
    return (
      <div className="space-y-1">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Bedside Vitals</div>
        <div className="font-mono text-xs text-slate-900">
          {[
            content.systolic && content.diastolic ? `BP: ${content.systolic}/${content.diastolic} mmHg` : null,
            content.heartRate ? `HR: ${content.heartRate} bpm` : null,
            content.spo2 ? `SpO2: ${content.spo2}%` : null,
            content.temperature ? `Temp: ${content.temperature} °C` : null,
            content.respiratoryRate ? `RR: ${content.respiratoryRate} /min` : null,
          ].filter(Boolean).join("  |  ")}
        </div>
      </div>
    );
  }

  // 7. Prescription Orders
  if (type === "PRESCRIPTION" || Array.isArray(content.items)) {
    return (
      <div className="space-y-1">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Prescription Orders</div>
        {Array.isArray(content.items) ? (
          <ul className="space-y-0.5">
            {content.items.map((it: any, idx: number) => (
              <li key={idx} className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400">•</span>
                <strong className="font-semibold text-slate-900">{it.medicationDisplay}</strong>
                <span className="text-slate-600">
                  - {it.doseValue} {it.doseUnit}, {it.route}, {it.frequency || "daily"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-xs text-slate-800">{content.medicationDisplay || "Prescription item"}</div>
        )}
      </div>
    );
  }

  // 8. SOAP Note
  if (type === "SOAP_NOTE" || (content.subjective && content.objective)) {
    return (
      <div className="space-y-1 text-xs">
        {content.subjective && (
          <div>
            <strong className="font-bold text-[12px] text-slate-900">S: </strong>
            <span>{String(content.subjective)}</span>
          </div>
        )}
        {content.objective && (
          <div>
            <strong className="font-bold text-[12px] text-slate-900">O: </strong>
            <span>{String(content.objective)}</span>
          </div>
        )}
        {content.assessment && (
          <div>
            <strong className="font-bold text-[12px] text-slate-900">A: </strong>
            <span>{String(content.assessment)}</span>
          </div>
        )}
        {content.plan && (
          <div>
            <strong className="font-bold text-[12px] text-slate-900">P: </strong>
            <span>{String(content.plan)}</span>
          </div>
        )}
      </div>
    );
  }

  // 9. Nursing Bedside Note
  if (type === "NURSING_NOTE" || content.nursingNote || content.note) {
    const note = content.nursingNote?.note || content.note || content.text;
    return (
      <div className="space-y-1 text-xs">
        <div className="font-bold text-[12px] text-slate-900 uppercase">Bedside Nursing Note</div>
        <ClinicalFormattedText text={String(note || "")} />
      </div>
    );
  }

  // 10. Fluid Intake / Output
  if (type === "FLUID_IO" || content.fluidIo || content.amount) {
    const f = content.fluidIo || content;
    return (
      <div className="space-y-1 text-xs font-mono">
        <div className="font-bold text-[12px] text-slate-900 uppercase font-sans">Fluid Balance (I/O)</div>
        <div className="text-slate-900">
          {f.category}: <strong>{f.amount} {f.unit || "ml"}</strong>
          {f.notes && <span className="font-sans text-slate-600 ml-2">({f.notes})</span>}
        </div>
      </div>
    );
  }

  // 11. Consultation Full Note
  if (type === "CONSULTATION") {
    return (
      <div className="space-y-1.5 text-xs">
        {content.chiefComplaint && (
          <div>
            <div className="font-bold text-[12px] text-slate-900 uppercase">Chief Complaint</div>
            <div>{highlightClinicalTerms(String(content.chiefComplaint))}</div>
          </div>
        )}
        {content.historyOfPresentIllness && (
          <div>
            <div className="font-bold text-[12px] text-slate-900 uppercase">History of Present Illness</div>
            <div>{highlightClinicalTerms(String(content.historyOfPresentIllness))}</div>
          </div>
        )}
        {content.clinicalFindings && (
          <div>
            <div className="font-bold text-[12px] text-slate-900 uppercase">Physical Examination</div>
            <ClinicalFormattedText text={String(content.clinicalFindings)} />
          </div>
        )}
        {content.diagnosis && (
          <div>
            <div className="font-bold text-[12px] text-slate-900 uppercase">Diagnosis</div>
            <div className="font-semibold text-slate-900">
              {typeof content.diagnosis === "object" ? content.diagnosis.diagnosis : content.diagnosis}
            </div>
          </div>
        )}
        {content.treatmentPlan && (
          <div>
            <div className="font-bold text-[12px] text-slate-900 uppercase">Treatment Plan</div>
            <div>
              {typeof content.treatmentPlan === "object" ? content.treatmentPlan.plan : content.treatmentPlan}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Universal Safe Fallback: Never display raw JSON braces/brackets
  if (typeof content === "object" && content !== null) {
    const entries = Object.entries(content).filter(
      ([k, v]) => v !== null && v !== undefined && k !== "type"
    );
    if (entries.length === 0) return <span className="text-slate-400 italic text-xs">Empty entry</span>;

    return (
      <div className="space-y-1 text-xs">
        {entries.map(([key, val]) => (
          <div key={key}>
            <span className="font-bold text-slate-800">{formatCamelCase(key)}: </span>
            {Array.isArray(val) ? (
              <ul className="list-disc list-inside ml-2">
                {val.map((item, idx) => (
                  <li key={idx} className="text-slate-700">
                    {typeof item === "object" ? JSON.stringify(item) : String(item)}
                  </li>
                ))}
              </ul>
            ) : typeof val === "object" ? (
              <div className="ml-2 pl-2 border-l border-slate-200">
                {Object.entries(val).map(([subK, subV]) => (
                  <div key={subK}>
                    <span className="font-semibold text-slate-700">{formatCamelCase(subK)}: </span>
                    <span className="text-slate-800">{String(subV)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-slate-800">{highlightClinicalTerms(String(val))}</span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="text-xs text-slate-800 leading-normal">
      {highlightClinicalTerms(String(rawContent || ""))}
    </div>
  );
}

