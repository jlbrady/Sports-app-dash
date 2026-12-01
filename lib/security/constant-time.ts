/**
 * Compare two secrets in full, so the time taken does not reveal how much matched or which of
 * two values was wrong. Shared by the owner gate (`proxy.ts`) and the real-money switch.
 */
export function constantTimeEqual(left: string, right: string) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}
