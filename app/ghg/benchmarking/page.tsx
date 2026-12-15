import type { Metadata } from "next";
import { Benchmark } from "@/components/ghg/Benchmark";

export const metadata: Metadata = { title: "Benchmarking" };

export default function Page() {
  return <Benchmark />;
}
