"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { GameStream } from "@/lib/home/streams";

import o from "./stream-overlay.module.css";

/**
 * A ppv.st stream played in an overlay on this page (owner, 2026-12-06), with a button to open
 * it in a new tab instead. Esc (before clicking into the player), the backdrop or Close shuts
 * it. The bar over the top of the video fades after HIDE_AFTER_MS without the pointer on it or
 * around the player (movement inside the player is the player's own and can't be seen here),
 * and stays while a control has keyboard focus.
 *
 * The player runs UNSANDBOXED, by owner decision after a trial: it refuses any sandbox
 * ("Remove sandbox attributes on the iframe tag"). Unsandboxed it behaves as on ppv.st: its
 * ads open new tabs on clicks, and a click could navigate this tab. It is a cross-origin
 * frame, so it still cannot read this page, its data or its cookies; it is sent no referrer.
 */
type Playable = GameStream & { embedUrl: string };

const Play = createContext<((stream: Playable) => void) | null>(null);

/**
 * Holds the one open stream for the whole page, so it stays open while the list re-renders
 * (every second for the clock) or a game moves into LIVE NOW at kick-off.
 */
export function StreamPlayer({ children }: { children: ReactNode }) {
  const [playing, setPlaying] = useState<Playable | null>(null);
  const close = useCallback(() => setPlaying(null), []);
  return (
    <Play.Provider value={setPlaying}>
      {children}
      {playing ? <StreamOverlay key={playing.embedUrl} onClose={close} stream={playing} /> : null}
    </Play.Provider>
  );
}

/** Opens a stream in the page's overlay; null outside a StreamPlayer (chips then open a new tab). */
export function usePlayStream() {
  return useContext(Play);
}

export const HIDE_AFTER_MS = 3_000;

function StreamOverlay({ stream, onClose }: { stream: Playable; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  const [barShown, setBarShown] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showBar = useCallback(() => {
    setBarShown(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setBarShown(false), HIDE_AFTER_MS);
  }, []);
  useEffect(() => {
    showBar();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [showBar]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = scroll;
      before?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    // Events from a portal still bubble to the React parent (a clickable game row): stop them here.
    <div
      aria-label={`${stream.title} stream`}
      aria-modal="true"
      className={o.backdrop}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      onMouseMove={showBar}
      onTouchStart={showBar}
      role="dialog"
    >
      <div className={o.panel}>
        <div className={`${o.bar} ${barShown ? "" : o.barHidden}`} onFocus={showBar} onMouseEnter={showBar}>
          <b className={o.title}>{stream.title}</b>
          <span className={o.note}>ppv.st · unofficial stream · its ads may open new tabs</span>
          <a className={o.button} href={stream.url} onClick={onClose} referrerPolicy="no-referrer" rel="noopener noreferrer" target="_blank">
            Open in new tab <i aria-hidden>↗</i>
          </a>
          <button aria-label="Close stream" className={`${o.button} ${o.close}`} onClick={onClose} ref={close} type="button">
            ✕ <span>Close</span>
          </button>
        </div>
        <div className={o.frame}>
          <iframe
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="no-referrer"
            src={stream.embedUrl}
            title={`${stream.title} (ppv.st)`}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
