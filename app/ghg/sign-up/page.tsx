import type { Metadata } from "next";
import { GhgSignUp } from "@/components/ghg/SignUp";

export const metadata: Metadata = { title: "Create your account" };

export default function Page() {
  return <GhgSignUp />;
}
