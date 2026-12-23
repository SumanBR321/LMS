/** Date inputs work with days such as "2027-01-31". These are days in India, whatever the device says. */

const inIndia = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

export const toDateField = (iso: string | null) => (iso ? inIndia.format(new Date(iso)) : '');
/** Today, or a number of days before it. */
export const daysAgo = (days: number) => inIndia.format(new Date(Date.now() - days * 86_400_000));

export const startOfDay = (day: string) => (day ? `${day}T00:00:00+05:30` : null);
export const endOfDay = (day: string) => (day ? `${day}T23:59:59+05:30` : null);
