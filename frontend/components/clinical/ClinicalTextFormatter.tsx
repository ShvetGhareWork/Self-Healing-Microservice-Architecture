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
 * Highlights clinically important terms.
 * Per EHR specification: Do not wrap words in highlight chips. Use bold if emphasis is needed.
 * Red is reserved for critical alert words only (STAT, EMERGENT, CRITICAL).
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

    if (["STAT", "URGENT", "CRITICAL", "EMERGENT"].includes(upper)) {
      // Critical alert text in red, bold, no chip
      parts.push(
        <strong key={match.index} className="font-bold text-[#DC2626]">
          {word}
        </strong>
      );
    } else {
      // Plain bold emphasis, no background chip
      parts.push(
        <strong key={match.index} className="font-semibold text-[#111827]">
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
        <strong className="font-semibold text-[#111827] mr-1">
          {prefix}
        </strong>
      )}
      {parts}
    </>
  );
}

/**
 * Breaks clinical text into separate pointwise items if list patterns exist.
 */
export function extractPointwiseList(text: string): { isList: boolean; items: string[] } {
  if (!text || typeof text !== "string") return { isList: false, items: [] };
  const trimmed = text.trim();
  if (!trimmed) return { isList: false, items: [] };

  // Explicit newlines
  if (trimmed.includes("\n")) {
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim().replace(/^[-•*]\s*/, "").replace(/^\d+[\.\)]\s*/, ""))
      .filter((l) => l.length > 0);
    if (lines.length > 1) {
      return { isList: true, items: lines };
    }
  }

  // Numbered items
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

  // Bullet characters
  if (trimmed.includes("•")) {
    const parts = trimmed.split("•").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  // Semicolon-separated clinical items
  if (trimmed.includes(";")) {
    const parts = trimmed.split(";").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return { isList: true, items: parts };
    }
  }

  return { isList: false, items: [trimmed] };
}

/**
 * Visual pointwise text renderer with standard bullet formatting.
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
      <div className="text-[13px] text-[#374151] leading-relaxed">
        {highlightClinicalTerms(text)}
      </div>
    );
  }

  return (
    <ul className="space-y-1 pt-0.5 text-[13px] text-[#374151]">
      {items.map((item, idx) => (
        <li key={idx} className="flex items-start gap-2 leading-relaxed">
          <span className="text-[#6B7280] font-mono select-none">
            {ordered ? `${idx + 1}.` : "•"}
          </span>
          <span className="flex-1">{highlightClinicalTerms(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Formatted section row with plain bold category header (NOT a bordered badge chip).
 */
export function ClinicalSectionRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
  badgeColor?: string;
}) {
  return (
    <div className="py-1 first:pt-0 last:pb-0">
      <div className="text-[12px] font-bold text-[#111827] uppercase tracking-normal mb-0.5">
        {label}
      </div>
      <div className="text-[13px] text-[#374151]">{children}</div>
    </div>
  );
}
