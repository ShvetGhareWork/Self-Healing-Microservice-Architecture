import type { Metadata } from "next";
import AdmissionsPage from "@/pages/admissionspage/AdmissionsPage";

export const metadata: Metadata = {
  title: "Inpatient Admissions & Bed Allocation",
  description:
    "Patient triage, attending physician assignments, department wards, and bed allocation management.",
};

export default function Page() {
  return <AdmissionsPage />;
}
