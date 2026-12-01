"use client";

import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import RadioButtonUncheckedRoundedIcon from "@mui/icons-material/RadioButtonUncheckedRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { useState, type FormEvent } from "react";

import { requestMode } from "@/components/live/use-live-status";
import type { LiveStatusDto } from "@/lib/live/types";
import { blockingGates, money } from "@/lib/live/view";

/**
 * Turning real money ON: shows the hard limits and what is not ready, then asks for the site
 * password and an explicit confirmation. The password goes only to this site's own server
 * route, which checks it against the configured site password; it is never stored in the browser.
 */
export function ArmDialog({
  open,
  status,
  onClose
}: {
  open: boolean;
  status: LiveStatusDto | null;
  onClose: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocked = status ? blockingGates(status) : [];
  const ready = Boolean(status?.can_arm);

  function close() {
    setPassword("");
    setConfirmed(false);
    setError(null);
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await requestMode("live", { password, confirm: confirmed });
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not turn on real money");
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog fullWidth maxWidth="xs" onClose={busy ? undefined : close} open={open}>
      <Box component="form" onSubmit={submit}>
        <DialogTitle sx={{ fontWeight: 700 }}>Turn on real-money trading?</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography color="text.secondary" variant="body2">
              New paper signals will also be placed as real Kalshi orders. Paper trading keeps
              running either way. You can switch back to Paper at any time without a password.
            </Typography>

            {status ? (
              <Box
                component="dl"
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1.5,
                  display: "grid",
                  gap: 0.5,
                  gridTemplateColumns: "1fr auto",
                  m: 0,
                  px: 1.5,
                  py: 1.25,
                  "& dt": { color: "text.secondary", fontSize: "0.85rem" },
                  "& dd": { fontSize: "0.85rem", fontWeight: 600, m: 0, textAlign: "right" }
                }}
              >
                <dt>Bet size</dt>
                <dd>{money(status.limits.stake_per_order)} per order</dd>
                <dt>Max loss per day</dt>
                <dd>
                  {money(status.limits.max_daily_loss)} ({money(status.today.loss_remaining)} left today)
                </dd>
                <dt>Open positions</dt>
                <dd>
                  {status.exposure.open_positions} of {status.limits.max_open_positions}
                </dd>
                <dt>Per game</dt>
                <dd>{status.limits.max_open_per_game}</dd>
              </Box>
            ) : null}

            {blocked.length ? (
              <Alert severity="warning" variant="outlined">
                <Typography sx={{ fontWeight: 600, mb: 0.5 }} variant="body2">
                  Not ready: {status?.can_arm_reason}
                </Typography>
                <Stack component="ul" spacing={0.25} sx={{ m: 0, pl: 0, listStyle: "none" }}>
                  {status?.gates
                    .filter((gate) => gate.id !== "armed")
                    .map((gate) => (
                      <Stack component="li" direction="row" key={gate.id} spacing={0.75} sx={{ alignItems: "center" }}>
                        {gate.ok ? (
                          <CheckCircleRoundedIcon color="success" sx={{ fontSize: 16 }} />
                        ) : (
                          <RadioButtonUncheckedRoundedIcon color="warning" sx={{ fontSize: 16 }} />
                        )}
                        <Typography variant="caption">
                          {gate.label}
                          {gate.ok ? "" : ` — ${gate.detail}`}
                        </Typography>
                      </Stack>
                    ))}
                </Stack>
              </Alert>
            ) : null}

            <TextField
              autoComplete="current-password"
              autoFocus
              disabled={busy || !ready}
              label="Site password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={confirmed}
                  disabled={busy || !ready}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
              }
              label={
                <Typography variant="body2">
                  I understand this trades real money within the limits above.
                </Typography>
              }
            />
            {error ? (
              <Alert role="alert" severity="error">
                {error}
              </Alert>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button disabled={busy} onClick={close}>
            Stay on Paper
          </Button>
          <Button
            color="error"
            disabled={busy || !ready || !confirmed || !password}
            type="submit"
            variant="contained"
          >
            {busy ? "Turning on…" : "Turn on real money"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
