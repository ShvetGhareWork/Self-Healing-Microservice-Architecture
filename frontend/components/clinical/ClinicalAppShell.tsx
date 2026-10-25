"use client";

import React from "react";
import EhrWorkstationShell from "./EhrWorkstationShell";

interface ClinicalAppShellProps {
  children: React.ReactNode;
  activeNav?: string;
  facilityName?: string;
  title?: string;
  patientContext?: {
    patientId: string | number;
    patientName?: string;
    mrn?: string;
  };
}

export default function ClinicalAppShell({
  children,
}: ClinicalAppShellProps) {
  return <EhrWorkstationShell>{children}</EhrWorkstationShell>;
}
