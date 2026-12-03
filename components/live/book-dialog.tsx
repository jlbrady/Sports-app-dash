"use client";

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

import { requestBook } from "@/components/live/use-live-status";
import type { LiveStatusDto } from "@/lib/live/types";
import { booksOn, money, venueLabel } from "@/lib/live/view";

/**
 * Switching one book ON for real money: like turning real money on, it asks for the site
 * password and an explicit confirmation, checked by this site's own server route. Switching a
 * book OFF never opens this dialog.
 */
export function BookDialog({
  book,
  status,
  onClose
}: {
  book: string | null;
  status: LiveStatusDto;
  onClose: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = venueLabel(book);
  const others = booksOn(status)
    .filter((b) => b !== book)
    .map((b) => venueLabel(b));

  function close() {
    setPassword("");
    setConfirmed(false);
    setError(null);
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!book) return;
    setBusy(true);
    setError(null);
    try {
      await requestBook(book, true, { password, confirm: confirmed });
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : `Could not switch ${name} on`);
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog fullWidth maxWidth="xs" onClose={busy ? undefined : close} open={book !== null}>
      <Box component="form" onSubmit={submit}>
        <DialogTitle sx={{ fontWeight: 700 }}>Let {name} receive real money?</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography color="text.secondary" variant="body2">
              {others.length
                ? `${name} will compete with ${others.join(" and ")}: each signal goes to the book with the best expected profit.`
                : `${name} will be the only book that receives real money.`}{" "}
              Orders are sent only while real money is ON. The limits are shared across books (
              {money(status.limits.stake_per_order)} per order, {money(status.limits.max_daily_loss)} max loss per day,{" "}
              {status.limits.max_open_per_game} per game). You can switch a book off at any time without a password.
            </Typography>
            <FormControlLabel
              control={<Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />}
              label={`Yes, send real orders to ${name}`}
            />
            <TextField
              autoComplete="current-password"
              disabled={busy}
              label="Site password"
              onChange={(e) => setPassword(e.target.value)}
              required
              type="password"
              value={password}
            />
            {error ? <Alert severity="error">{error}</Alert> : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button color="error" disabled={busy || !confirmed || !password} type="submit" variant="contained">
            Switch {name} on
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
