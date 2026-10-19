import { useEffect, useState } from "react";

/** Her `intervalMs`'de bir güncellenen şimdiki zaman (geri sayım için). */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
