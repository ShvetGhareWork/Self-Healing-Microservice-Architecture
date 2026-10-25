import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Cormorant_Garamond } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:3000"),
  title: {
    default: "MediCore | Hospital Platform & Clinical Infrastructure",
    template: "%s | MediCore Healthcare",
  },
  description:
    "A mission-critical healthcare platform connecting patients, clinicians, departments, and bedside inpatient operations with real-time sync.",
  keywords: [
    "Healthcare",
    "Clinical Station",
    "Hospital Management",
    "Inpatient Admissions",
    "Electronic Medical Records",
    "Pharmacy & Prescriptions",
  ],
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/icon.svg" }],
  },
};

export default function RootLayout({
                                     children,
                                   }: Readonly<{
  children: React.ReactNode;
}>) {
  return (
      <html lang="en">
      <body
          className={`${inter.variable} ${jakarta.variable} ${cormorant.variable} antialiased`}
      >
      {children}
      </body>
      </html>
  );
}