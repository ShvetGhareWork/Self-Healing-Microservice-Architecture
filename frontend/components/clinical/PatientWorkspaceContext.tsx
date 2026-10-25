"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { getPatientById, PatientDto } from "@/lib/api/patientApi";
import {
  getPatientEncounters,
  createEncounter,
  EncounterDto,
  PageResponse,
} from "@/lib/api/clinicalApi";
import { clinicalCache, cacheKeys } from "@/lib/api/cache";

export interface PatientWorkspaceContextType {
  patientId: string;
  patient: PatientDto | null;
  isLoadingPatient: boolean;
  patientError: string | null;
  encounters: EncounterDto[];
  selectedEncounterId: string | null;
  setSelectedEncounterId: (id: string | null) => void;
  isLoadingEncounters: boolean;
  encountersError: string | null;
  loadPatient: (force?: boolean) => Promise<void>;
  loadEncounters: (force?: boolean) => Promise<void>;
  handleCreateQuickEncounter: () => Promise<void>;
  isCreatingEncounter: boolean;
  patientDisplayName: string;
  displayMrn: string;
  formatBloodGroup: (bg: string | undefined) => string;
  calculateAge: (dobString: string | undefined) => string;
  formatDateTime: (isoString: string | undefined) => string;
}

const PatientWorkspaceContext = createContext<PatientWorkspaceContextType | null>(null);

export function usePatientWorkspace() {
  const context = useContext(PatientWorkspaceContext);
  return context;
}

interface PatientWorkspaceProviderProps {
  patientId: string;
  children: React.ReactNode;
}

export function PatientWorkspaceProvider({
  patientId,
  children,
}: PatientWorkspaceProviderProps) {
  // Synchronous cache lookup for instantaneous rendering without loading flicker
  const cachedPatient = clinicalCache.get<PatientDto>(cacheKeys.patient(patientId));
  const cachedEncounters = clinicalCache.get<PageResponse<EncounterDto>>(cacheKeys.encounters(patientId));

  const [patient, setPatient] = useState<PatientDto | null>(() => cachedPatient || null);
  const [isLoadingPatient, setIsLoadingPatient] = useState<boolean>(() => !cachedPatient);
  const [patientError, setPatientError] = useState<string | null>(null);

  const [encounters, setEncounters] = useState<EncounterDto[]>(() => cachedEncounters?.items || []);
  const initialEncId = cachedEncounters?.items?.[0]?.encounterId || null;
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(() => initialEncId);
  const [isLoadingEncounters, setIsLoadingEncounters] = useState<boolean>(() => !cachedEncounters);
  const [encountersError, setEncountersError] = useState<string | null>(null);

  const [isCreatingEncounter, setIsCreatingEncounter] = useState<boolean>(false);

  // Helper functions
  const formatBloodGroup = useCallback((bg: string | undefined): string => {
    if (!bg) return "UNKNOWN";
    const formatted = bg
      .replace("_POSITIVE", "+")
      .replace("_NEGATIVE", "-")
      .replace("_POS", "+")
      .replace("_NEG", "-")
      .replace("_", " ");
    return formatted || "UNKNOWN";
  }, []);

  const calculateAge = useCallback((dobString: string | undefined): string => {
    if (!dobString) return "N/A";
    try {
      const birth = new Date(dobString);
      if (isNaN(birth.getTime())) return "N/A";
      const diff = Date.now() - birth.getTime();
      const ageDate = new Date(diff);
      const age = Math.abs(ageDate.getUTCFullYear() - 1970);
      return `${age}y`;
    } catch {
      return "N/A";
    }
  }, []);

  const formatDateTime = useCallback((isoString: string | undefined): string => {
    if (!isoString) return "N/A";
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, []);

  // Fetch patient
  const loadPatient = useCallback(
    async (force = false) => {
      if (!clinicalCache.get(cacheKeys.patient(patientId)) || force) {
        setIsLoadingPatient(true);
      }
      setPatientError(null);
      try {
        const p = await getPatientById(patientId, force);
        setPatient(p);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load patient demographics";
        setPatientError(msg);
      } finally {
        setIsLoadingPatient(false);
      }
    },
    [patientId]
  );

  // Fetch encounters
  const loadEncounters = useCallback(
    async (force = false) => {
      if (!clinicalCache.get(cacheKeys.encounters(patientId)) || force) {
        setIsLoadingEncounters(true);
      }
      setEncountersError(null);
      try {
        const res = await getPatientEncounters(patientId, 0, 50, force);
        const items = res.items || [];
        setEncounters(items);
        if (items.length > 0 && !selectedEncounterId) {
          setSelectedEncounterId(items[0].encounterId);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load patient encounters";
        setEncountersError(msg);
      } finally {
        setIsLoadingEncounters(false);
      }
    },
    [patientId, selectedEncounterId]
  );

  useEffect(() => {
    loadPatient();
    loadEncounters();
  }, [loadPatient, loadEncounters]);

  // Create Quick Encounter
  const handleCreateQuickEncounter = useCallback(async () => {
    setIsCreatingEncounter(true);
    try {
      const newEnc = await createEncounter(patientId, {
        externalReferences: {
          department: "General Medicine",
          reason: "Clinical Follow-up & Progress Assessment",
        },
      });
      await loadEncounters(true);
      setSelectedEncounterId(newEnc.encounterId);
    } catch {
      // non-fatal
    } finally {
      setIsCreatingEncounter(false);
    }
  }, [patientId, loadEncounters]);

  const patientDisplayName = useMemo(() => {
    if (!patient) return `Patient #${patientId}`;
    if (patient.name) return patient.name;
    if (patient.firstName || patient.lastName) {
      return `${patient.firstName || ""} ${patient.lastName || ""}`.trim();
    }
    return `Patient #${patientId}`;
  }, [patient, patientId]);

  const displayMrn = useMemo(() => {
    if (!patient) return String(patientId).startsWith("PT-") ? patientId : `PT-2026-${patientId}`;
    return patient.patientId || `#${patient.id}`;
  }, [patient, patientId]);

  const contextValue = useMemo<PatientWorkspaceContextType>(
    () => ({
      patientId,
      patient,
      isLoadingPatient,
      patientError,
      encounters,
      selectedEncounterId,
      setSelectedEncounterId,
      isLoadingEncounters,
      encountersError,
      loadPatient,
      loadEncounters,
      handleCreateQuickEncounter,
      isCreatingEncounter,
      patientDisplayName,
      displayMrn,
      formatBloodGroup,
      calculateAge,
      formatDateTime,
    }),
    [
      patientId,
      patient,
      isLoadingPatient,
      patientError,
      encounters,
      selectedEncounterId,
      isLoadingEncounters,
      encountersError,
      loadPatient,
      loadEncounters,
      handleCreateQuickEncounter,
      isCreatingEncounter,
      patientDisplayName,
      displayMrn,
      formatBloodGroup,
      calculateAge,
      formatDateTime,
    ]
  );

  return (
    <PatientWorkspaceContext.Provider value={contextValue}>
      {children}
    </PatientWorkspaceContext.Provider>
  );
}
