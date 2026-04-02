import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { AppThemeProvider } from "@/components/app-theme-provider";
import "./globals.css";

const bodyFont = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-body"
});

const monoFont = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"]
});

export const metadata: Metadata = {
  metadataBase: new URL("https://sillysportsdash.com"),
  title: "Silly Sports Dash",
  applicationName: "Silly Sports Dash",
  description:
    "Grafana-inspired sports control room for New York teams and Michigan basketball and hockey.",
  alternates: {
    canonical: "/"
  },
  openGraph: {
    title: "Silly Sports Dash",
    description:
      "Grafana-inspired sports control room for New York teams and Michigan basketball and hockey.",
    siteName: "Silly Sports Dash",
    type: "website",
    url: "/"
  },
  twitter: {
    card: "summary_large_image",
    title: "Silly Sports Dash",
    description:
      "Grafana-inspired sports control room for New York teams and Michigan basketball and hockey."
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${monoFont.variable}`}>
      <body>
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <AppThemeProvider>{children}</AppThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
