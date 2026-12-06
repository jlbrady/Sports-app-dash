import Link from "next/link";

import { tone, usd } from "@/lib/home/format";
import { useTimeZone } from "@/components/time-zone";
import type { HomeSnapshot } from "@/lib/home/snapshot";

import s from "./home.module.css";

/**
 * Real-money figures across the top, each linking to /live (the Paper/Live switch stays in the
 * site header and on /live; nothing here can change it). Paper trades are summed separately.
 */
export function MoneyStrip({ snapshot, now }: { snapshot: HomeSnapshot; now: number }) {
  const zone = useTimeZone();
  const m = snapshot.money;
  const paper = snapshot.positions.filter((p) => !p.real);
  return (
    <header className={s.header} aria-label="Money">
      <div className={s.cells}>
        {m ? (
          <>
            <Cell href="/live" hot={m.armed} label="MODE" title="Real money on or off — change it with the Paper/Live switch" value={m.armed ? "REAL $" : "PAPER"} />
            <Cell href="/live" label="TODAY" t={tone(m.todayPnl)} title="Real-money result today" value={usd(m.todayPnl, { signed: true })} />
            <Cell href="/live" label="ALL TIME" t={tone(m.netPnl)} title="Real-money result, all settled bets" value={usd(m.netPnl, { signed: true })} />
            <Cell href="/live" label="RIDING" title={`${m.openPositions} open real-money bets`} value={usd(m.openCost, { cents: false })} />
            <Cell href="/live" label="MODEL" t={tone(m.openExpected)} title="What the model expects the open real-money bets to make" value={usd(m.openExpected, { signed: true })} />
            <Cell href="/live" label="LOSS STOP" title="Today's losses against the daily loss limit" value={`${Math.round(m.lossUsed)}/${Math.round(m.lossLimit)}`} />
            {m.venues.map((v) => (
              <Cell dot={v.state} href="/live" key={v.id} label={v.label.toUpperCase()} title={`${v.label}${v.id === "novig" ? " trading subaccount" : ""}: ${v.stateLabel} — ${v.detail}`} value={usd(v.balance, { cents: false })} />
            ))}
          </>
        ) : (
          <Cell href="/live" label="REAL MONEY" t="dim" title="The real-money status could not be read" value="UNAVAILABLE" />
        )}
        {paper.length ? (
          <Cell
            href="/research/trades"
            label="PAPER OPEN"
            title={`${paper.length} open paper trades`}
            value={`${paper.length} · ${usd(paper.reduce((sum, p) => sum + (p.cost ?? 0), 0), { cents: false })}`}
          />
        ) : null}
      </div>
      <div className={s.clock} suppressHydrationWarning>
        {new Date(now).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: zone })}
      </div>
    </header>
  );
}

function Cell({ label, value, t, hot, dot, href, title }: { label: string; value: string; t?: string; hot?: boolean; dot?: string; href: string; title: string }) {
  return (
    <Link className={`${s.cell} ${hot ? s.cellHot : ""}`} href={href} title={title}>
      <span>
        {dot ? <i className={s[`st_${dot}`]} /> : null}
        {label}
      </span>
      <b className={t ? s[t] : undefined}>{value}</b>
    </Link>
  );
}

/** Latest settled real-money bets and the system health roll-up. */
export function Footer({ snapshot }: { snapshot: HomeSnapshot }) {
  return (
    <footer className={s.footer}>
      <div className={s.finals}>
        <Link className={s.footLabel} href="/live">
          REAL-MONEY RESULTS
        </Link>
        {snapshot.settled.length === 0 ? <span className={s.dim}>None yet</span> : null}
        {snapshot.settled.slice(0, 8).map((p) => (
          <span className={s.final} key={p.id}>
            <b className={s[p.state === "won" ? "pos" : p.state === "lost" ? "neg" : "flat"]}>{p.state === "won" ? "W" : p.state === "lost" ? "L" : "P"}</b>
            {p.bet}
            <em className={s[tone(p.netPnl)]}>{usd(p.netPnl, { signed: true })}</em>
          </span>
        ))}
      </div>
      <Link className={s.sys} href="/system">
        <span className={s.footLabel}>SYSTEM</span>
        {(snapshot.system?.checks ?? []).map((c) => (
          <i className={s[`h_${c.status}`]} key={c.label} title={`${c.label}: ${c.summary}`} />
        ))}
        <span>{snapshot.system?.headline.toUpperCase() ?? "UNKNOWN"}</span>
      </Link>
    </footer>
  );
}
