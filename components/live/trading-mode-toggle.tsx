"use client";

import { Box, ButtonBase, CircularProgress, Snackbar, Tooltip } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState } from "react";

import { ArmDialog } from "@/components/live/arm-dialog";
import { requestMode, useLiveStatus } from "@/components/live/use-live-status";
import { GUEST_HINT, useCanChange } from "@/components/viewer";
import { TOGGLE_META, toggleState } from "@/lib/live/view";

const PAPER = "#2f5b9a";
const LIVE = "#c62828";

/**
 * Header switch between Paper and Live (real money). Live asks for the site password in a
 * dialog; Paper takes effect on one click, because stopping must never be harder than starting.
 */
export function TradingModeToggle() {
  const { status, error } = useLiveStatus();
  const [dialog, setDialog] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const canChange = useCanChange();
  const state = toggleState(error && !status ? null : status);
  const live = state === "live" || state === "live_blocked";

  async function goPaper() {
    if (!live || busy) return;
    setBusy(true);
    try {
      await requestMode("paper");
      setNotice("Real money is OFF. Paper trading continues.");
    } catch (failure) {
      setNotice(failure instanceof Error ? failure.message : "Could not switch to Paper");
    } finally {
      setBusy(false);
    }
  }

  const segment = (active: boolean, color: string) => ({
    alignItems: "center",
    backgroundColor: active ? color : "transparent",
    borderRadius: "5px",
    color: active ? "#ffffff" : "text.secondary",
    display: "flex",
    fontSize: "0.8rem",
    fontWeight: 700,
    gap: 0.5,
    height: 28,
    px: 1.25,
    transition: "background-color 120ms ease",
    "&:hover": { backgroundColor: active ? color : alpha(color, 0.1) },
    "&:focus-visible": { outline: `2px solid ${alpha(color, 0.7)}`, outlineOffset: 1 }
  });

  return (
    <>
      <Tooltip title={canChange ? TOGGLE_META[state].hint : `${TOGGLE_META[state].hint} ${GUEST_HINT}`}>
        <Box
          aria-label="Trading mode"
          role="group"
          sx={{
            border: `1px solid ${live ? alpha(LIVE, 0.6) : alpha("#1b2533", 0.16)}`,
            borderRadius: "7px",
            display: "flex",
            flexShrink: 0,
            gap: 0.25,
            p: 0.25
          }}
        >
          <ButtonBase
            aria-pressed={!live}
            disabled={busy || state === "unknown" || !canChange}
            onClick={goPaper}
            sx={segment(!live && state !== "unknown", PAPER)}
          >
            Paper
          </ButtonBase>
          <ButtonBase
            aria-pressed={live}
            disabled={busy || state === "unknown" || !canChange}
            onClick={() => (live ? undefined : setDialog(true))}
            sx={segment(live, LIVE)}
          >
            {busy ? <CircularProgress color="inherit" size={12} /> : null}
            {state === "live_blocked" ? "Live !" : "Live"}
          </ButtonBase>
        </Box>
      </Tooltip>
      <ArmDialog onClose={() => setDialog(false)} open={dialog && canChange} status={status} />
      <Snackbar
        anchorOrigin={{ horizontal: "center", vertical: "bottom" }}
        autoHideDuration={4000}
        message={notice}
        onClose={() => setNotice(null)}
        open={Boolean(notice)}
      />
    </>
  );
}
