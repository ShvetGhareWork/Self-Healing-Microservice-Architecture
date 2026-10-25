import type { Metadata } from "next";
import RegisterPage from "../../pages/registerpage/RegisterPage";

export const metadata: Metadata = {
  title: "Patient & Clinician Registration",
  description:
    "Register for your secure patient health account or hospital staff credentials with MediCore.",
};

export default function Page() {
  return <RegisterPage />;
}
