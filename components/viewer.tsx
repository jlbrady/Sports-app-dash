"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Whether the person looking is signed in (from the root layout, lib/security/viewer.ts).
 * Visitors can read everything; controls that change something are shown disabled with a
 * sign-in link. Display only: the server refuses a visitor's change regardless.
 */
const SignedIn = createContext(true);

export function ViewerProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  return <SignedIn.Provider value={signedIn}>{children}</SignedIn.Provider>;
}

export function useSignedIn() {
  return useContext(SignedIn);
}
