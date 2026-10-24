import type { Metadata } from "next";
import PatientPortal from "@/components/patient/PatientPortal";

export const metadata: Metadata = {
  title: "Patient Health Portal & Medications",
  description:
    "View your personal inpatient records, doctor-prescribed medications, clinical safety guides, and hospital encounter timelines.",
};

export default function PortalPage() {
  return <PatientPortal />;
}
