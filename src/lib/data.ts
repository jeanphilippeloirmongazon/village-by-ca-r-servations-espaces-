import { isSupabaseConfigured, supabase } from "./supabase/client";
import type { Reservation, Space } from "./supabase/types";
import { FALLBACK_SPACES } from "./spaces-fallback";
import { addFallbackReservation, getFallbackReservations } from "./reservations-store";

export async function getSpaces(): Promise<Space[]> {
  if (!isSupabaseConfigured) return FALLBACK_SPACES;

  const { data, error } = await supabase
    .from("spaces")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getReservationsInRange(
  rangeStartISO: string,
  rangeEndISO: string
): Promise<Reservation[]> {
  if (!isSupabaseConfigured) {
    return getFallbackReservations().filter(
      (r) => r.start_time < rangeEndISO && r.end_time > rangeStartISO
    );
  }

  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .lt("start_time", rangeEndISO)
    .gt("end_time", rangeStartISO)
    .order("start_time", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export type CreateReservationInput = {
  space_id: string;
  title: string;
  reserved_by: string;
  reserved_by_email?: string;
  start_time: string;
  end_time: string;
};

export async function createReservation(
  input: CreateReservationInput
): Promise<Reservation> {
  if (!isSupabaseConfigured) {
    return addFallbackReservation({
      space_id: input.space_id,
      title: input.title,
      reserved_by: input.reserved_by,
      reserved_by_email: input.reserved_by_email ?? null,
      start_time: input.start_time,
      end_time: input.end_time,
    });
  }

  const { data, error } = await supabase
    .from("reservations")
    .insert(input)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}
