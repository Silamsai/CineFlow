// Cinema times are Indian Standard Time (UTC+05:30, no DST), whatever the
// server's own time zone is (Workers run in UTC).
const IST_OFFSET_MS = 330 * 60 * 1000;

/** Midnight IST, `dayOffset` days from today, as a UTC Date */
export const istDayStart = (dayOffset = 0, now = new Date()) => {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + dayOffset) - IST_OFFSET_MS);
};

/** A wall-clock time in IST on a given day */
export const istTime = (dayOffset: number, hour: number, minute: number) =>
  new Date(istDayStart(dayOffset).getTime() + (hour * 60 + minute) * 60 * 1000);

/** Midnight IST of a 'YYYY-MM-DD' date (null if invalid) */
export const istDateStart = (date: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) - IST_OFFSET_MS) : null;
};
