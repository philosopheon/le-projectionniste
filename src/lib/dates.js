function partsInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
}

export function isoDateInTimeZone(date = new Date(), timeZone = "Europe/Bucharest") {
  const { year, month, day } = partsInTimeZone(date, timeZone);
  return `${year}-${month}-${day}`;
}

export function addDaysToIso(isoDate, days) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function releaseWindow({ now = new Date(), timeZone = "Europe/Bucharest", days = 7 } = {}) {
  const startDate = isoDateInTimeZone(now, timeZone);
  return {
    startDate,
    endDate: addDaysToIso(startDate, Math.max(0, days - 1))
  };
}

export function formatRomanianDate(isoDate) {
  return formatLocalizedDate(isoDate, "ro-RO", "Data nu este anunțată");
}

export function formatEnglishDate(isoDate) {
  return formatLocalizedDate(isoDate, "en-US", "Date not announced");
}

export function formatLocalizedDate(isoDate, locale = "en-US", missingText = "Date not announced") {
  if (!isoDate) return missingText;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatBilingualDate(isoDate) {
  if (!isoDate) return "Date not announced / Data nu este anunțată";
  return `${formatEnglishDate(isoDate)} / ${formatRomanianDate(isoDate)}`;
}

export function yearFromIso(isoDate) {
  return /^\d{4}-/.test(isoDate ?? "") ? isoDate.slice(0, 4) : "";
}
