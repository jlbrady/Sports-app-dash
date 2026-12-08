"use client";

import { useEffect, useState } from "react";

/** The home page's colour schemes, shared with the research lab (one choice per device). */
export const SHADES = [
  { id: "blue", label: "Blue", swatch: ["#edf1f7", "#1d4ed8"] },
  { id: "navy", label: "Navy", swatch: ["#0c1a33", "#7cb2ff"] }
] as const;
export type Shade = (typeof SHADES)[number]["id"];
const SHADE_KEY = "ssd-home-shade";

/** `?theme=navy`, else this device's last choice, else Blue. */
export function useShade(): [Shade, (id: Shade) => void] {
  const [shade, setShade] = useState<Shade>("blue");
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("theme") ?? window.localStorage.getItem(SHADE_KEY);
    if (SHADES.some((x) => x.id === wanted)) setShade(wanted as Shade);
  }, []);
  const pick = (id: Shade) => {
    setShade(id);
    window.localStorage.setItem(SHADE_KEY, id);
  };
  return [shade, pick];
}
