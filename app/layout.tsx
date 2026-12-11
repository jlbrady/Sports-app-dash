import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { Analytics } from "@vercel/analytics/next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";

import { AppThemeProvider } from "@/components/app-theme-provider";
import { AppHeader } from "@/components/app-header";
import { TimeZoneProvider } from "@/components/time-zone";
import { ViewerProvider } from "@/components/viewer";
import { isSignedIn } from "@/lib/security/viewer";
import { getViewerZone } from "@/lib/time-zone-server";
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
  title: "NY + Michigan Sports Operations Board",
  description:
    "Grafana-inspired sports control room for New York teams and Michigan basketball and hockey."
};

export default async function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  const [signedIn, zone] = await Promise.all([isSignedIn(), getViewerZone()]);
  return (
    <html lang="en" className={`${bodyFont.variable} ${monoFont.variable}`}>
      <body>
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <AppThemeProvider>
            <ViewerProvider signedIn={signedIn}>
              <TimeZoneProvider zone={zone}>
                <AppHeader />
                {children}
              </TimeZoneProvider>
            </ViewerProvider>
          </AppThemeProvider>
        </AppRouterCacheProvider>
        {/* Vercel Web Analytics (owner request 2026-12-11): page views, no cookies. */}
        <Analytics />
      </body>
    </html>
  );
}
