import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Clinical Terminal & Inpatient Care",
    template: "%s | MediCore Clinical",
  },
  description:
    "Point-of-care clinical workstation, active bedside encounters, vitals telemetry, and electronic medication administration.",
};

export default function ClinicalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-screen bg-slate-50 text-slate-900">{children}</div>;
}
