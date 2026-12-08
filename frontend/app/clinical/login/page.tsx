"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BrowserQRCodeReader, IScannerControls } from "@zxing/browser";
import { badgeLogin } from "@/lib/api/clinicalAuth";
import { storeAuthSession, extractRoles, getRedirectPathForRoles } from "@/lib/auth";
import { 
  QrCode, 
  KeyRound, 
  Camera, 
  AlertCircle, 
  CheckCircle2, 
  Activity, 
  RefreshCw, 
  ShieldCheck,
  Stethoscope
} from "lucide-react";
import Link from "next/link";

function ClinicalLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"qr" | "manual">("qr");
  
  // Manual form state
  const [staffId, setStaffId] = useState("");
  const [badgeToken, setBadgeToken] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const hasScannedRef = useRef(false);

  // Check URL query parameters for session / auth errors
  useEffect(() => {
    const errorParam = searchParams?.get("error");
    if (errorParam === "invalid-session" || errorParam === "invalid_session") {
      setErrorMessage("Authentication session was invalid or expired. Please scan your QR badge again.");
    } else if (errorParam === "session-expired") {
      setErrorMessage("Your clinical session has expired. Please authenticate to continue.");
    } else if (errorParam === "unauthorized") {
      setErrorMessage("Your staff account is not authorized for this terminal station.");
    }
  }, [searchParams]);

  const startScanner = async () => {
    setCameraError(null);
    hasScannedRef.current = false;
    
    if (!videoRef.current) return;

    try {
      const codeReader = new BrowserQRCodeReader();
      setIsScanning(true);

      const controls = await codeReader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        async (result, error) => {
          if (result && !hasScannedRef.current) {
            hasScannedRef.current = true;
            const text = result.getText();
            try {
              let parsedStaffId = "";
              let parsedBadgeToken = "";

              if (text.startsWith("{") && text.endsWith("}")) {
                const parsed = JSON.parse(text);
                parsedStaffId = parsed.staffId || "";
                parsedBadgeToken = parsed.badgeToken || "";
              } else if (text.includes(":")) {
                const parts = text.split(":");
                parsedStaffId = parts[0];
                parsedBadgeToken = parts[1];
              } else {
                parsedBadgeToken = text;
              }

              if (parsedStaffId && parsedBadgeToken) {
                stopScanner();
                await handleBadgeAuth(parsedStaffId, parsedBadgeToken);
              } else {
                setErrorMessage("Invalid QR Code format. Please scan the QR code from your credential email.");
                hasScannedRef.current = false;
              }
            } catch (err: unknown) {
              setErrorMessage("Failed to process QR code content.");
              hasScannedRef.current = false;
            }
          }
        }
      );

      controlsRef.current = controls;
    } catch (err: unknown) {
      console.error("Camera access error:", err);
      setCameraError("Unable to access camera. Please check camera permissions or use manual entry.");
      setIsScanning(false);
    }
  };

  const stopScanner = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setIsScanning(false);
  };

  useEffect(() => {
    if (activeTab === "qr") {
      startScanner();
    } else {
      stopScanner();
    }

    return () => {
      stopScanner();
    };
  }, [activeTab]);

  const handleBadgeAuth = async (sId: string, bToken: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage("Credentials recognized. Authenticating...");

    try {
      const res = await badgeLogin({
        staffId: sId.trim(),
        badgeToken: bToken.trim(),
      });

      const token = res.jwt || res.token;
      const userId = res.id || res.userId;

      if (!token) {
        throw new Error("No authorization token received from server.");
      }

      const resolvedRoles = extractRoles(token);
      storeAuthSession(token, userId, {
        fullName: res.fullName || res.username || sId,
        username: res.username || sId,
        email: res.email || "",
        staffId: res.staffId || sId,
        roles: res.roles || resolvedRoles,
        initials: (res.fullName || "ST").substring(0, 2).toUpperCase(),
      });

      const targetPath = getRedirectPathForRoles(resolvedRoles.length > 0 ? resolvedRoles : (res.roles || []));
      setSuccessMessage("Authentication verified. Loading Workstation...");
      stopScanner();

      setTimeout(() => {
        window.location.href = targetPath;
      }, 300);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Badge authentication failed";
      setErrorMessage(msg);
      setSuccessMessage(null);
      hasScannedRef.current = false;
      if (activeTab === "qr") {
        startScanner();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffId.trim() || !badgeToken.trim()) {
      setErrorMessage("Please enter both Staff ID and Badge Token.");
      return;
    }
    stopScanner();
    await handleBadgeAuth(staffId, badgeToken);
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex flex-col justify-between font-sans">
      {/* Slim Top Bar Header */}
      <header className="h-10 bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800 tracking-tight">
            MediCore EHR | Point-of-Care Bedside Station
          </span>
          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-[2px] bg-blue-50 text-[#1D4ED8] border border-blue-200 font-semibold">
            Clinical Workstation
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-slate-600 hover:text-slate-900 text-xs font-medium hover:underline"
          >
            General Login
          </Link>
          <span className="text-slate-300">|</span>
          <Link
            href="/admin/login"
            className="text-[#1D4ED8] hover:underline text-xs font-semibold"
          >
            Admin Console
          </Link>
        </div>
      </header>

      {/* Main Authentication Card */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
          {/* Header Strip */}
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
              <ShieldCheck className="size-4 text-[#1D4ED8]" />
              Bedside Terminal Access
            </div>
            <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-[2px] border border-emerald-200">
              Station Online
            </span>
          </div>

          <div className="space-y-1 mb-4">
            <h1 className="text-base font-bold text-slate-900 uppercase tracking-tight">
              Clinician Authentication
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Scan verified physical/digital QR badge or input provisioned hardware badge token.
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#F9FAFB] rounded-[2px] border border-[#D1D5DB] mb-4 text-xs">
            <button
              type="button"
              onClick={() => {
                setActiveTab("qr");
                setErrorMessage(null);
                startScanner();
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 font-semibold rounded-[2px] transition-colors cursor-pointer ${
                activeTab === "qr"
                  ? "bg-white text-slate-900 border border-[#D1D5DB]"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <QrCode className="w-3.5 h-3.5 text-slate-500" />
              Scan QR Badge
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("manual");
                setErrorMessage(null);
                stopScanner();
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 font-semibold rounded-[2px] transition-colors cursor-pointer ${
                activeTab === "manual"
                  ? "bg-white text-slate-900 border border-[#D1D5DB]"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 text-slate-500" />
              Manual Token
            </button>
          </div>

          {/* Alerts */}
          {errorMessage && (
            <div className="mb-4 p-2.5 rounded-[3px] bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-2.5 rounded-[3px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{successMessage}</span>
            </div>
          )}

          {/* Tab 1: QR Scanner */}
          {activeTab === "qr" && (
            <div className="flex flex-col items-center">
              <div className="relative w-full aspect-square max-w-[240px] bg-slate-950 rounded-[3px] overflow-hidden border border-[#D1D5DB] flex items-center justify-center shadow-none">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  muted
                  playsInline
                />

                {/* Plain Viewfinder Box */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
                  <div className="relative w-full h-full border border-blue-400/60 rounded-[2px]">
                    {isScanning && (
                      <div className="w-full h-0.5 bg-[#1D4ED8] absolute top-0 animate-bounce" />
                    )}
                  </div>
                </div>

                {cameraError && (
                  <div className="absolute inset-0 bg-slate-900/90 p-4 flex flex-col items-center justify-center text-center gap-2">
                    <Camera className="w-6 h-6 text-slate-400" />
                    <p className="text-xs text-slate-300">{cameraError}</p>
                    <button
                      type="button"
                      onClick={startScanner}
                      className="mt-1 text-xs text-blue-300 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry Camera
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500 text-center mt-3">
                Align MediCore staff QR badge within viewfinder rectangle
              </p>
            </div>
          )}

          {/* Tab 2: Manual Entry */}
          {activeTab === "manual" && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                  Staff Identifier (Staff ID)
                </label>
                <input
                  type="text"
                  placeholder="e.g. DOC-2026-0001 or NRS-2026-0001"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  className="w-full px-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                  Badge Security Token
                </label>
                <input
                  type="password"
                  placeholder="Paste or enter badge security token"
                  value={badgeToken}
                  onChange={(e) => setBadgeToken(e.target.value)}
                  className="w-full px-3 py-1.5 bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1D4ED8] font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-2 px-3 bg-[#1D4ED8] hover:bg-blue-800 text-white font-semibold rounded-[3px] text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-none"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Verifying Credentials...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Authenticate Bedside Terminal
                  </>
                )}
              </button>
            </form>
          )}

          {/* Footer info inside card */}
          <div className="mt-5 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1 font-medium text-emerald-700 font-mono">
              <Activity className="w-3 h-3 text-emerald-600" /> Bedside Sync Ready
            </span>
            <span>Terminal Station #WS-401</span>
          </div>
        </div>
      </main>

      {/* Slim EHR Footer */}
      <footer className="h-9 bg-white border-t border-[#D1D5DB] px-4 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Point-of-Care EHR Sync Active</span>
        </div>
        <div>Authorized Clinical Personnel Only · HIPAA Protected Workstation</div>
      </footer>
    </div>
  );
}

export default function ClinicalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center text-slate-600 text-xs">Loading Clinical Station...</div>}>
      <ClinicalLoginContent />
    </Suspense>
  );
}
