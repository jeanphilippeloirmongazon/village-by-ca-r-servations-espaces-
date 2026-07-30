import type { Reservation } from "./supabase/types";

/**
 * In-memory fallback store, used only when Supabase isn't configured yet.
 * Lets the app be browsed/demoed end-to-end before a real project is wired up.
 * State lives for the lifetime of the browser tab (client-side module scope).
 */
let reservations: Reservation[] = [];
let nextId = 1;
type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

export function subscribeFallbackReservations(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFallbackReservations(): Reservation[] {
  return reservations;
}

export function addFallbackReservation(
  input: Omit<Reservation, "id" | "created_at">
): Reservation {
  const reservation: Reservation = {
    ...input,
    id: `local-${nextId++}`,
    created_at: new Date().toISOString(),
  };
  reservations = [...reservations, reservation];
  notify();
  return reservation;
}
