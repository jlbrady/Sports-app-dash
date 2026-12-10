"use client";

import { ThemeProvider } from "@mui/material/styles";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { SHADES, useShade } from "@/components/home/use-shade";
import { BookSelector } from "@/components/research/book-selector";
import { parseBook, withBook } from "@/lib/research/books";
import { labTheme } from "@/lib/research/lab-theme";

import s from "@/components/home/home.module.css";
import u from "@/components/home/up-next.module.css";
import l from "./lab.module.css";

export const LAB_TABS = [
  { href: "/research", label: "STRATEGIES" },
  { href: "/research/explorer", label: "EXPLORER" },
  { href: "/research/edges", label: "EDGES NOW" },
  { href: "/research/trades", label: "PAPER TRADES" },
  { href: "/research/performance", label: "RESULTS" },
  { href: "/research/history", label: "HISTORY" },
  { href: "/research/observations", label: "OBSERVATIONS" }
] as const;

/**
 * The research lab's frame in the home page's design (owner, 2026-12-08): the same colours
 * (Blue/Navy, one choice per device, shared with the home page), type and controls. The
 * existing table pages inside keep their MUI components on a matching theme.
 */
export function LabShell({ children, fonts }: { children: ReactNode; fonts: string }) {
  const [shade, pickShade] = useShade();
  const pathname = usePathname() ?? "/research";
  const book = parseBook(useSearchParams()?.get("book"));
  // The board and the explorer bring their own controls: no book bar.
  const board = pathname === "/research" || pathname === "/research/explorer";

  return (
    <div className={`${fonts} ${s.page} ${s[`theme_${shade}`]}`}>
      <header className={l.head}>
        <h1 className={l.title}>
          RESEARCH LAB<small>PAPER TRADING · NO REAL ORDERS FROM HERE</small>
        </h1>
        <span className={`${u.shades} ${l.shadeBox}`} role="radiogroup" aria-label="Colour">
          {SHADES.map((x) => (
            <button aria-checked={shade === x.id} key={x.id} onClick={() => pickShade(x.id)} role="radio" title={`${x.label} colours`} type="button">
              <i style={{ background: `linear-gradient(135deg, ${x.swatch[0]} 50%, ${x.swatch[1]} 50%)` }} />
              {x.label}
            </button>
          ))}
        </span>
      </header>
      <nav aria-label="Research sections" className={l.nav}>
        {LAB_TABS.map((tab) => (
          <Link aria-current={pathname === tab.href ? "page" : undefined} href={withBook(tab.href, book)} key={tab.href}>
            {tab.label}
          </Link>
        ))}
      </nav>
      <ThemeProvider theme={labTheme(shade)}>
        <main className={l.body} id="main-content">
          {board ? null : (
            <div className={l.bookBar}>
              <p className={l.intro}>
                Pregame asks on Kalshi, Novig and ProphetX priced against Pinnacle no-vig odds. Kalshi
                positions are simulated $10 taker fills; the best-venue strategy takes one $10 position per
                game on whichever book is most lucrative. Results settle from each venue&apos;s final result;
                ProphetX publishes none, so its positions settle from the matching Kalshi contract.
              </p>
              <BookSelector />
            </div>
          )}
          {children}
        </main>
      </ThemeProvider>
    </div>
  );
}
