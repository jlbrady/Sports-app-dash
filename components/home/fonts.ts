import { Oxanium, Share_Tech_Mono } from "next/font/google";

// The home page's type, declared once and shared with the research lab (owner, 2026-12-08).
const display = Oxanium({ subsets: ["latin"], variable: "--home-display", weight: ["500", "600", "700", "800"] });
const led = Share_Tech_Mono({ subsets: ["latin"], variable: "--home-led", weight: ["400"] });

export const homeFonts = `${display.variable} ${led.variable}`;
