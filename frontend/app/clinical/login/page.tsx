"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BrowserQRCodeReader, IScannerControls } from "@zxing/browser";
import { badgeLogin } from "@/lib/api/clinicalAuth";
import { storeAuthSession } from "@/lib/auth";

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
        async (result) => {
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
                setErrorMessage("Invalid QR Code format. Please scan the QR code from your credential badge.");
                hasScannedRef.current = false;
              }
            } catch {
              setErrorMessage("Failed to process QR code content.");
              hasScannedRef.current = false;
            }
          }
        }
      );

      controlsRef.current = controls;
    } catch (err: unknown) {
      console.error("Camera access error:", err);
      setCameraError("Unable to access camera device. Please verify camera permissions or use manual token entry.");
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
    setSuccessMessage("Credentials recognized. Verifying with authentication server...");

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

      setSuccessMessage("Authentication verified. Opening Clinical Terminal...");
      stopScanner();

      setTimeout(() => {
        window.location.href = "/clinical/dashboard";
      }, 250);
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
    <div className="min-h-screen bg-[#F3F4F6] text-[#111827] flex flex-col justify-between font-sans text-[13px]">
      {/* 1 Slim Top Bar (36px) */}
      <header className="h-[36px] bg-white border-b border-[#D1D5DB] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[13px] text-[#111827]">MediCore EHR</span>
          <span className="text-[#9CA3AF]">|</span>
          <span className="text-[12px] text-[#4B5563]">Terminal Authentication</span>
        </div>
        <Link
          href="/admin/login"
          className="text-[12px] text-[#2563EB] hover:underline"
        >
          Admin Console
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-[420px] bg-white border border-[#D1D5DB] rounded-[3px] p-6 shadow-none">
          <div className="border-b border-[#E5E7EB] pb-3 mb-4">
            <h1 className="text-[18px] font-semibold text-[#111827] leading-tight">
              Clinician Sign In
            </h1>
            <p className="text-[12px] text-[#6B7280] mt-1">
              Scan clinician badge or enter terminal token to open session.
            </p>
          </div>

          {/* Flat text tabs with 2px underline */}
          <div className="flex items-center gap-4 border-b border-[#D1D5DB] mb-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab("qr");
                setErrorMessage(null);
                startScanner();
              }}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "qr"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              Scan QR Badge
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("manual");
                setErrorMessage(null);
                stopScanner();
              }}
              className={`pb-2 text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === "manual"
                  ? "border-b-2 border-[#2563EB] text-[#111827] font-semibold"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              Manual Token
            </button>
          </div>

          {/* Alerts */}
          {errorMessage && (
            <div className="mb-4 p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-[3px] text-[#DC2626] text-[12px]">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-2.5 bg-[#F0FDF4] border border-[#86EFAC] rounded-[3px] text-[#16A34A] text-[12px]">
              {successMessage}
            </div>
          )}

          {/* QR Scanner Mode */}
          {activeTab === "qr" && (
            <div className="flex flex-col items-center">
              <div className="relative w-full aspect-square max-w-[260px] bg-[#111827] rounded-[3px] overflow-hidden border border-[#9CA3AF] flex items-center justify-center">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  muted
                  playsInline
                />

                {/* Plain Reticle Overlay */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
                  <div className="relative w-full h-full border border-white/40">
                    {isScanning && (
                      <div className="w-full h-0.5 bg-[#2563EB] absolute top-1/2 -translate-y-1/2 opacity-75" />
                    )}
                  </div>
                </div>

                {cameraError && (
                  <div className="absolute inset-0 bg-[#111827]/95 p-4 flex flex-col items-center justify-center text-center gap-2">
                    <p className="text-[12px] text-white/90">{cameraError}</p>
                    <button
                      type="button"
                      onClick={startScanner}
                      className="mt-2 text-[12px] text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      Retry Camera
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[12px] text-[#6B7280] text-center mt-3">
                Hold your clinical QR badge in front of the lens.
              </p>
            </div>
          )}

          {/* Manual Entry Mode */}
          {activeTab === "manual" && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Staff ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. DOC-2026-0001 or NRS-2026-0001"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Badge Token
                </label>
                <input
                  type="password"
                  placeholder="Enter 32-character security token"
                  value={badgeToken}
                  onChange={(e) => setBadgeToken(e.target.value)}
                  className="w-full h-[32px] px-2.5 bg-white border border-[#D1D5DB] rounded-[3px] text-[13px] font-mono text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-[34px] mt-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-[13px] rounded-[3px] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? "Authenticating..." : "Authorize Station"}
              </button>
            </form>
          )}

          <div className="mt-5 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#6B7280]">
            <span>Station Status: Operational</span>
            <span className="font-mono">v4.2.1</span>
          </div>
        </div>
      </main>

      {/* Slim Bottom Footer */}
      <footer className="h-[30px] border-t border-[#D1D5DB] bg-white px-4 flex items-center justify-between text-[11px] text-[#6B7280] shrink-0">
        <span>MediCore EHR Workstation</span>
        <span>Authorized Clinical Personnel Only • Protected Health Information (PHI)</span>
      </footer>
    </div>
  );
}

export default function ClinicalLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] text-[13px]">
          Loading Terminal...
        </div>
      }
    >
      <ClinicalLoginContent />
    </Suspense>
  );
}
