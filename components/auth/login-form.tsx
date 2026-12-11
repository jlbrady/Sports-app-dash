"use client";

import LockRoundedIcon from "@mui/icons-material/LockRounded";
import { Alert, Box, Button, Checkbox, FormControlLabel, Paper, Stack, TextField, Typography } from "@mui/material";
import { useState, type FormEvent } from "react";

import { BrandMark } from "@/components/brand-mark";

export function LoginForm({ next }: { next: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [trust, setTrust] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password, trust, next })
      });
      const body = (await response.json()) as { ok: boolean; error?: string; next?: string };
      if (!response.ok || !body.ok) throw new Error(body.error ?? "Sign-in failed.");
      // Full navigation so the server renders the page with the new cookie.
      window.location.assign(body.next ?? "/");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-in failed.");
      setBusy(false);
    }
  }

  return (
    <Box component="main" id="main-content" sx={{ display: "grid", minHeight: "70vh", placeItems: "center", px: 2, py: 6 }}>
      <Paper component="form" onSubmit={submit} sx={{ maxWidth: 380, p: { xs: 3, sm: 4 }, width: "100%" }} variant="outlined">
        <Stack gap={2.25}>
          <Stack alignItems="center" direction="row" gap={1.25}>
            <BrandMark size={36} />
            <Box>
              <Typography sx={{ fontWeight: 600 }} variant="h6">
                Sign in
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Sign in to see SillySportsDash.
              </Typography>
            </Box>
          </Stack>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <TextField
            autoComplete="username"
            autoFocus
            label="Username"
            name="username"
            onChange={(e) => setUsername(e.target.value)}
            required
            slotProps={{ htmlInput: { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } }}
            value={username}
          />
          <TextField
            autoComplete="current-password"
            label="Password"
            name="password"
            onChange={(e) => setPassword(e.target.value)}
            required
            type="password"
            value={password}
          />
          <FormControlLabel
            control={<Checkbox checked={trust} onChange={(e) => setTrust(e.target.checked)} />}
            label={
              <Box>
                <Typography variant="body2">Trust this device</Typography>
                <Typography color="text.secondary" variant="caption">
                  {trust ? "Stay signed in for 90 days, renewed each visit." : "Stay signed in for 7 days."}
                </Typography>
              </Box>
            }
          />
          <Button disabled={busy || !username.trim() || !password} size="large" startIcon={<LockRoundedIcon />} type="submit" variant="contained">
            {busy ? "Signing in…" : "Sign in"}
          </Button>
          <Typography color="text.secondary" variant="caption">
            Turning real money on always asks for the owner password again.
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
}
