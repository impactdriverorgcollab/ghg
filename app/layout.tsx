import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { RegisterWorker } from "@/components/uecs/RegisterWorker";

// Same typeface as the Impact Driver product. Two weights only: regular and semibold.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
});

export const viewport: Viewport = { themeColor: "#10705a" };

export const metadata: Metadata = {
  title: {
    default: "Environmental Compliance | Impact Driver",
    template: "%s | Environmental Compliance",
  },
  description: "Track the regulatory requirements, obligations, permits, evidence and corrective actions of an upstream oil and gas operator.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <RegisterWorker />
      </body>
    </html>
  );
}
