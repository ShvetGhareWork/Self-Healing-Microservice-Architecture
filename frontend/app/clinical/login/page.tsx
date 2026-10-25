
"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BrowserQRCodeReader, IScannerControls } from "@zxing/browser";
import { badgeLogin } from "@/lib/api/clinicalAuth";
import { storeAuthSession } from "@/lib/auth";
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
    setSuccessMessage("Credentials recognized! Authenticating...");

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

      storeAuthSession(token, userId, {
        fullName: res.fullName || res.username || sId,
        username: res.username || sId,
        email: res.email || "",
        staffId: res.staffId || sId,
        roles: res.roles || ["DOCTOR"],
        initials: (res.fullName || "DR").substring(0, 2).toUpperCase(),
      });

      setSuccessMessage("Authentication verified. Loading Clinical Dashboard...");
      stopScanner();

      // Reliable browser redirect so cookies take effect synchronously in middleware
      setTimeout(() => {
        window.location.href = "/clinical/dashboard";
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100 text-slate-900 flex flex-col justify-between font-sans selection:bg-teal-100 selection:text-teal-900">
      {/* Top Header */}
      <header className="px-4 sm:px-8 py-3.5 border-b border-slate-200/80 flex items-center justify-between backdrop-blur-md bg-white/80 shrink-0 z-20 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-teal-600 flex items-center justify-center text-white font-black text-sm shadow-sm">
            M
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-slate-900 text-sm sm:text-base">MediCore</span>
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-teal-50 border border-teal-200/60 text-teal-700 font-bold tracking-wider">
                Clinical Terminal
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block">Point-of-Care Bedside Station & Active Inpatient Records</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push("/admin/login")}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition-colors px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium shadow-2xs cursor-pointer"
          >
            Admin Console
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-6 relative overflow-hidden">
        {/* Subtle Ambient Background Accents */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] h-[480px] bg-teal-100/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/3 right-1/4 w-72 h-72 bg-sky-100/30 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md relative z-10 space-y-3.5">
          {/* Security Banner Card */}
          <div className="rounded-2xl border border-slate-200 bg-white/95 p-6 sm:p-8 backdrop-blur-xl shadow-xl shadow-slate-200/60">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-teal-700 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="size-4 text-teal-600" />
                Bedside Terminal Access
              </div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Station Online
              </span>
            </div>

            {/* Header Branding Inside Card */}
            <div className="flex flex-col items-center text-center mb-5">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/60 text-teal-700 flex items-center justify-center shadow-xs mb-2">
                <Stethoscope className="w-6 h-6 text-teal-600" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Clinician Sign In
              </h1>
              <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
                Scan your verified clinical QR badge or enter your digital badge token to begin your bedside shift.
              </p>
            </div>

            {/* Tab switch */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70 mb-5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("qr");
                  setErrorMessage(null);
                  startScanner();
                }}
                className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  activeTab === "qr"
                    ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <QrCode className="w-3.5 h-3.5 text-teal-600" />
                Scan QR Badge
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("manual");
                  setErrorMessage(null);
                  stopScanner();
                }}
                className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  activeTab === "manual"
                    ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 text-teal-600" />
                Manual Token
              </button>
            </div>

            {/* Alerts */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{successMessage}</span>
              </div>
            )}

            {/* Tab 1: QR Scanner */}
            {activeTab === "qr" && (
              <div className="flex flex-col items-center">
                <div className="relative w-full aspect-square max-w-[280px] bg-slate-900 rounded-2xl overflow-hidden border-2 border-slate-200 flex items-center justify-center group shadow-inner">
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    muted
                    playsInline
                  />

                  {/* Viewfinder Overlay Frame */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
                    <div className="relative w-full h-full border-2 border-teal-400/40 rounded-xl">
                      {/* Corner accents */}
                      <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-teal-400" />
                      <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-teal-400" />
                      <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-teal-400" />
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-teal-400" />

                      {/* Scanning active laser line animation */}
                      {isScanning && (
                        <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-teal-400 to-transparent absolute top-0 animate-bounce" />
                      )}
                    </div>
                  </div>

                  {cameraError && (
                    <div className="absolute inset-0 bg-slate-900/90 p-4 flex flex-col items-center justify-center text-center gap-2">
                      <Camera className="w-8 h-8 text-slate-400" />
                      <p className="text-xs text-slate-300">{cameraError}</p>
                      <button
                        type="button"
                        onClick={startScanner}
                        className="mt-2 text-xs text-teal-400 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                      >
                        <RefreshCw className="w-3 h-3" /> Retry Camera
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-500 text-center mt-3.5">
                  Hold your MediCore QR credential badge up to the camera
                </p>
              </div>
            )}

            {/* Tab 2: Manual Entry */}
            {activeTab === "manual" && (
              <form onSubmit={handleManualSubmit} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Staff ID
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. DOC-2026-0001 or NRS-2026-0001"
                    value={staffId}
                    onChange={(e) => setStaffId(e.target.value)}
                    className="w-full pl-3.5 pr-3.5 py-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 font-mono transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Badge Security Token
                  </label>
                  <input
                    type="password"
                    placeholder="Paste or enter 32-char badge token"
                    value={badgeToken}
                    onChange={(e) => setBadgeToken(e.target.value)}
                    className="w-full pl-3.5 pr-3.5 py-2 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 font-mono transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 py-2.5 px-4 bg-[#111827] hover:bg-slate-800 text-white font-semibold rounded-xl text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Verifying Credentials...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Authenticate Terminal
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Footer info inside card */}
            <div className="mt-6 pt-3.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-emerald-700">
                <Activity className="w-3.5 h-3.5 text-emerald-500" /> Bedside Sync Ready
              </span>
              <span>MediCore Care v4.2.1</span>
            </div>
          </div>
        </div>
      </main>

      {/* Page Bottom Footer */}
      <footer className="px-4 sm:px-8 py-3 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 bg-white/60 shrink-0 gap-1.5 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Point-of-Care EHR Sync Active</span>
        </div>
        <div>Authorized Clinical Personnel Only · HIPAA Protected</div>
      </footer>
    </div>
  );
}

export default function ClinicalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm">Loading Clinical Station...</div>}>
      <ClinicalLoginContent />
    </Suspense>
  );
}
