"""
Zero-dependency generator for realistic hospital diagnostic PDF reports.
Outputs 5 sample PDFs into ../sample-reports/ for testing AI/PDFBox extraction.
"""

from pathlib import Path


def _escape_pdf_text(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def write_simple_pdf(output_path: Path, title: str, lines: list[tuple[str, bool, int]]):
    """
    Create a clean single-page A4 PDF using Helvetica / Helvetica-Bold.
    Each entry in `lines` is (text, is_bold, font_size).
    """
    commands = []
    # Header bar
    commands.append("0.114 0.306 0.847 rg")  # #1D4ED8
    commands.append("40 770 515 44 re f")
    commands.append("1 1 1 rg")
    commands.append("BT /F2 13 Tf 52 794 Td (" + _escape_pdf_text("MEDICORE DIAGNOSTIC & PATHOLOGY LABORATORY") + ") Tj ET")
    commands.append("BT /F1 9 Tf 52 780 Td (" + _escape_pdf_text(title) + ") Tj ET")

    # Body text
    commands.append("0.067 0.094 0.153 rg")  # #111827
    y = 742
    for text, is_bold, size in lines:
        if y < 60:
            break
        font = "/F2" if is_bold else "/F1"
        commands.append(f"BT {font} {size} Tf 45 {y} Td (" + _escape_pdf_text(text) + ") Tj ET")
        y -= (size + 6)

    # Footer
    commands.append("0.42 0.45 0.50 rg")
    commands.append("40 42 515 0.5 re f")
    commands.append("BT /F1 8 Tf 45 28 Td (" + _escape_pdf_text("MediCore EHR | Accredited Clinical Laboratory | Soft Copy for Electronic & Hard-Copy Print Use") + ") Tj ET")

    stream_bytes = "\n".join(commands).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii") + stream_bytes + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )

    output_path.write_bytes(bytes(pdf))


REPORTS = {
    "CBC_Complete_Blood_Count_Normal.pdf": (
        "HEMATOLOGY REPORT - COMPLETE BLOOD COUNT (CBC)",
        [
            ("Specimen: Whole Blood (EDTA) | Status: Final Verified | Analyzer: Sysmex XN-1000", False, 9),
            ("", False, 6),
            ("PARAMETER | VALUE | UNIT | REFERENCE RANGE | FLAG", True, 9),
            ("WBC Count | 6.8 | x10^3/uL | 4.5 - 11.0 | NORMAL", False, 9),
            ("RBC Count | 4.82 | x10^6/uL | 4.20 - 5.90 | NORMAL", False, 9),
            ("Hemoglobin | 14.3 | g/dL | 12.0 - 17.5 | NORMAL", False, 9),
            ("Hematocrit | 42.1 | % | 36.0 - 50.0 | NORMAL", False, 9),
            ("Platelets | 248 | x10^3/uL | 150 - 450 | NORMAL", False, 9),
            ("", False, 8),
            ("CLINICAL SUMMARY:", True, 10),
            ("All hematologic indices including leukocyte count, hemoglobin, and platelet count are", False, 9),
            ("within normal adult reference intervals. No acute cytopenia or leukocytosis detected.", False, 9),
            ("", False, 6),
            ("IMPRESSION:", True, 10),
            ("Normal Complete Blood Count. No acute hematologic abnormality.", False, 9),
        ],
    ),
    "CBC_Severe_Anemia_Critical.pdf": (
        "HEMATOLOGY REPORT - COMPLETE BLOOD COUNT (CRITICAL ALERT)",
        [
            ("Specimen: Whole Blood (EDTA) | Priority: STAT | Analyzer: Sysmex XN-1000", False, 9),
            ("", False, 6),
            ("PARAMETER | VALUE | UNIT | REFERENCE RANGE | FLAG", True, 9),
            ("WBC Count | 15.4 | x10^3/uL | 4.5 - 11.0 | HIGH", False, 9),
            ("Hemoglobin | 6.4 | g/dL | 12.0 - 17.5 | CRITICAL", False, 9),
            ("Hematocrit | 20.2 | % | 36.0 - 50.0 | CRITICAL", False, 9),
            ("MCV | 71.0 | fL | 80.0 - 100.0 | LOW", False, 9),
            ("Platelets | 495 | x10^3/uL | 150 - 450 | HIGH", False, 9),
            ("", False, 8),
            ("CLINICAL SUMMARY:", True, 10),
            ("Patient exhibits critical microcytic anemia (Hemoglobin 6.4 g/dL, Hematocrit 20.2%)", False, 9),
            ("accompanied by reactive thrombocytosis and mild leukocytosis. Immediate attending", False, 9),
            ("physician notification and type-and-screen for packed RBC transfusion advised.", False, 9),
            ("", False, 6),
            ("IMPRESSION:", True, 10),
            ("Critical microcytic anemia with reactive thrombocytosis; urgent clinical correlation required.", False, 9),
        ],
    ),
    "BMP_Basic_Metabolic_Panel_Renal_Alert.pdf": (
        "CLINICAL CHEMISTRY - BASIC METABOLIC PANEL (BMP)",
        [
            ("Specimen: Serum (SST Gold Top) | Priority: URGENT | Analyzer: Cobas c503", False, 9),
            ("", False, 6),
            ("PARAMETER | VALUE | UNIT | REFERENCE RANGE | FLAG", True, 9),
            ("Sodium (Na+) | 133 | mmol/L | 136 - 145 | LOW", False, 9),
            ("Potassium (K+) | 5.9 | mmol/L | 3.5 - 5.1 | CRITICAL", False, 9),
            ("Chloride (Cl-) | 99 | mmol/L | 98 - 107 | NORMAL", False, 9),
            ("Bicarbonate (CO2) | 18 | mmol/L | 22 - 29 | LOW", False, 9),
            ("BUN | 42 | mg/dL | 7 - 20 | HIGH", False, 9),
            ("Creatinine | 2.6 | mg/dL | 0.7 - 1.3 | HIGH", False, 9),
            ("Glucose | 164 | mg/dL | 70 - 99 | HIGH", False, 9),
            ("", False, 8),
            ("CLINICAL SUMMARY:", True, 10),
            ("Significant azotemia (Creatinine 2.6 mg/dL, BUN 42 mg/dL) with critical", False, 9),
            ("hyperkalemia (5.9 mmol/L) and mild metabolic acidosis (CO2 18 mmol/L). Findings", False, 9),
            ("suggest acute kidney injury; continuous ECG monitoring and nephrology review advised.", False, 9),
            ("", False, 6),
            ("IMPRESSION:", True, 10),
            ("Acute renal impairment with critical hyperkalemia and mild anion-gap acidosis.", False, 9),
        ],
    ),
    "Lipid_Panel_Routine.pdf": (
        "CLINICAL CHEMISTRY - FASTING LIPID PANEL",
        [
            ("Specimen: Serum (SST Gold Top) | Priority: ROUTINE | Analyzer: Cobas c503", False, 9),
            ("", False, 6),
            ("PARAMETER | VALUE | UNIT | REFERENCE RANGE | FLAG", True, 9),
            ("Total Cholesterol | 238 | mg/dL | 125 - 200 | HIGH", False, 9),
            ("LDL Cholesterol | 158 | mg/dL | 0 - 100 | HIGH", False, 9),
            ("HDL Cholesterol | 41 | mg/dL | 40 - 80 | NORMAL", False, 9),
            ("Triglycerides | 195 | mg/dL | 0 - 150 | HIGH", False, 9),
            ("", False, 8),
            ("CLINICAL SUMMARY:", True, 10),
            ("Elevated total cholesterol (238 mg/dL), LDL-C (158 mg/dL), and triglycerides", False, 9),
            ("(195 mg/dL) consistent with moderate dyslipidemia. Lifestyle modification and", False, 9),
            ("statin risk-stratification recommended on outpatient follow-up.", False, 9),
            ("", False, 6),
            ("IMPRESSION:", True, 10),
            ("Mixed hyperlipidemia with elevated LDL cholesterol.", False, 9),
        ],
    ),
    "CT_Chest_With_Contrast_PE.pdf": (
        "RADIOLOGY & DIAGNOSTIC IMAGING - CT CHEST WITH IV CONTRAST",
        [
            ("Modality: 128-Slice CT Angiography | Priority: URGENT | Contrast: Iohexol 100 mL", False, 9),
            ("", False, 6),
            ("PARAMETER | VALUE | UNIT | REFERENCE RANGE | FLAG", True, 9),
            ("Pulmonary Arteries | Segmental Filling Defect (RLL) | qualitative | Patent | CRITICAL", False, 9),
            ("Right Ventricle / LV Ratio | 1.15 | ratio | < 1.0 | HIGH", False, 9),
            ("Lung Parenchyma | Mild Basilar Atelectasis | qualitative | Clear | HIGH", False, 9),
            ("Pleural Space | No Effusion | qualitative | Clear | NORMAL", False, 9),
            ("Mediastinum | No Lymphadenopathy | qualitative | Normal | NORMAL", False, 9),
            ("", False, 8),
            ("CLINICAL SUMMARY:", True, 10),
            ("CT pulmonary angiography demonstrates an acute segmental pulmonary embolism in the", False, 9),
            ("right lower lobe pulmonary artery with mild right ventricular strain (RV/LV 1.15).", False, 9),
            ("No pleural effusion or pneumothorax. Immediate anticoagulation evaluation indicated.", False, 9),
            ("", False, 6),
            ("IMPRESSION:", True, 10),
            ("Acute right lower lobe segmental pulmonary embolism with mild RV strain.", False, 9),
        ],
    ),
}


def main():
    out_dir = Path(__file__).resolve().parent.parent / "sample-reports"
    out_dir.mkdir(parents=True, exist_ok=True)
    for filename, (title, lines) in REPORTS.items():
        target = out_dir / filename
        write_simple_pdf(target, title, lines)
        print(f"Generated: {target}")


if __name__ == "__main__":
    main()
