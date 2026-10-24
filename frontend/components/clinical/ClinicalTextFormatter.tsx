import React from "react";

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
 * Highlights clinically important terms, acute conditions, risk factors, and prefixes.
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
      parts.push(
        <span
          key={match.index}
          className="font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/80 inline-block my-0.5"
        >
          {word}
        </span>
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
      ].includes(upper)
    ) {
      parts.push(
        <span
          key={match.index}
          className="font-bold text-[#006a61] bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200/80 inline-block my-0.5"
        >
          {word}
        </span>
      );
    } else if (
      ["HTN", "HLD", "DM", "CAD", "COPD", "PNA", "PE", "PCI", "CABG"].includes(
        upper
      )
    ) {
      parts.push(
        <span
          key={match.index}
          className="font-semibold text-slate-900 bg-slate-200/80 px-1 py-0.2 rounded text-[11px]"
        >
          {word}
        </span>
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
        <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px] mr-2 inline-block shadow-2xs border border-slate-200/60">
          {prefix}
        </span>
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

  // 4. Semicolon-separated clinical items (e.g., in medical histories, differential lists)
  if (trimmed.includes(";")) {
    const parts = trimmed.split(";").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  // 5. System: Finding pattern across sentences (e.g. "Cardiovascular: S1/S2 present. Respiratory: Clear.")
  const systemMatches = [...trimmed.matchAll(/(?:^|\.\s+)([A-Z][a-zA-Z\s]{2,18}:)/g)];
  if (systemMatches.length >= 2) {
    const parts = trimmed
      .split(/\.\s+(?=[A-Z][a-zA-Z\s]{2,18}:)/)
      .map((p) => p.trim().replace(/\.$/, ""))
      .filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  return { isList: false, items: [trimmed] };
}

/**
 * Visual pointwise text renderer with bullet or numbered indicator and term highlights.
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
      <div className="text-xs text-slate-700 leading-relaxed">
        {highlightClinicalTerms(text)}
      </div>
    );
  }

  return (
    <ul className="space-y-1.5 pt-0.5">
      {items.map((item, idx) => (
        <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
          {ordered ? (
            <span className="w-4.5 h-4.5 rounded-md bg-[#eff4ff] text-[#006a61] border border-[#006a61]/20 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 shadow-2xs">
              {idx + 1}
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-[#006a61] mt-2 shrink-0 shadow-xs" />
          )}
          <span className="flex-1">{highlightClinicalTerms(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Formatted section row with aligned category badge and structured content.
 */
export function ClinicalSectionRow({
  label,
  children,
  badgeColor = "slate",
}: {
  label: string;
  children: React.ReactNode;
  badgeColor?: "slate" | "teal" | "amber" | "emerald" | "sky" | "rose" | "purple";
}) {
  const badgeStyles = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    teal: "bg-teal-50 text-[#006a61] border-teal-200/80",
    amber: "bg-amber-50 text-amber-800 border-amber-200/80",
    emerald: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    sky: "bg-sky-50 text-sky-800 border-sky-200/80",
    rose: "bg-rose-50 text-rose-800 border-rose-200/80",
    purple: "bg-purple-50 text-purple-800 border-purple-200/80",
  }[badgeColor];

  return (
    <div className="space-y-1.5 py-1.5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <span
          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border shadow-2xs ${badgeStyles}`}
        >
          {label}
        </span>
      </div>
      <div className="pl-0.5">{children}</div>
    </div>
  );
}
