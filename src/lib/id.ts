export function createId(kind: string): string {
  const random = crypto.getRandomValues(new Uint8Array(16));
  const suffix = Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${kind}-${suffix}`;
}
