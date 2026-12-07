import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

// Same typeface as the Impact Driver product. Two weights only: regular and semibold.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "JV Tool | Impact Driver and Uptonville",
    template: "%s | JV Tool",
  },
  description:
    "Submit project data, have it validated by Uptonville experts, and receive a report aligned to NUPRC requirements.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
