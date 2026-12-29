import { useState, useEffect } from "react";
import type { ZodType } from "zod";

// Only display preferences live here. Never write study records by this route.
export function usePreference<T>(key: string, schema: ZodType<T>, fallback: T) {
  const name = "stoic.progress.v1." + key;
  const [value, set] = useState<T>(() => {
    try {
      const result = schema.safeParse(
        JSON.parse(localStorage.getItem(name) ?? "null"),
      );
      if (result.success) return result.data;
    } catch {
      /* optional storage */
    }
    return fallback;
  });
  const [unavailable, failed] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(name, JSON.stringify(value));
      failed(false);
    } catch {
      failed(true);
    }
  }, [name, value]);
  return [value, set, unavailable] as const;
}
