const DISPLAY_TIME_ZONE = "Asia/Shanghai";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: DISPLAY_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatShanghaiDate(value: Date | number | string): string {
  return dateFormatter.format(new Date(value));
}

export function formatShanghaiTime(value: Date | number | string): string {
  return timeFormatter.format(new Date(value));
}

export function formatShanghaiDateTime(value: Date | number | string): { date: string; time: string } {
  const date = new Date(value);
  return { date: formatShanghaiDate(date), time: formatShanghaiTime(date) };
}

export function addIsoDateDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) throw new Error("invalid ISO date");
  const value = new Date(Date.UTC(year, month - 1, day + days, 12));
  return value.toISOString().slice(0, 10);
}

export function shanghaiDateTimeToEpoch(date: string, time: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return Number.NaN;
  return Date.UTC(year, month - 1, day, hour - 8, minute);
}
