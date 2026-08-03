import { addDays, startOfWeek } from "date-fns";

export const DAY_COUNT = 5; // Monday to Friday
export const START_HOUR = 8;
export const END_HOUR = 19;

export function getWeekDays(anchor: Date): Date[] {
  const monday = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: DAY_COUNT }, (_, i) => addDays(monday, i));
}

export function getHourSlots(): number[] {
  return Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
}
