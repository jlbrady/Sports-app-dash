import type { Metadata } from "next";
import { Oxanium, Share_Tech_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { LabShell } from "@/components/research/lab/lab-shell";

export const metadata: Metadata = {
  title: "Research lab — SillySportsDash",
  description: "Every strategy, live, paper and testing, with its closing-line evidence."
};

// The home page's type (owner, 2026-12-08: the lab in line with the home page).
const display = Oxanium({ subsets: ["latin"], variable: "--home-display", weight: ["500", "600", "700", "800"] });
const led = Share_Tech_Mono({ subsets: ["latin"], variable: "--home-led", weight: ["400"] });

export default function ResearchLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <LabShell fonts={`${display.variable} ${led.variable}`}>{children}</LabShell>
    </Suspense>
  );
}
