import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { homeFonts } from "@/components/home/fonts";
import { LabShell } from "@/components/research/lab/lab-shell";

export const metadata: Metadata = {
  title: "Research lab — SillySportsDash",
  description: "Every strategy, live, paper and testing, with its closing-line evidence."
};

export default function ResearchLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <LabShell fonts={homeFonts}>{children}</LabShell>
    </Suspense>
  );
}
