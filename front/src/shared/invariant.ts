/** Internal invariant: external data is validated before reaching the domain. */
export function requireValue<T>(
  value: T | null | undefined,
  message: string,
): T {
  if (value === undefined || value === null) throw new Error(message);
  return value;
}
