/** Date inputs work with days such as "2027-01-31". These are days in India, whatever the device says. */

const inIndia = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

export const toDateField = (iso: string | null) => (iso ? inIndia.format(new Date(iso)) : '');
/** Today, or a number of days before it. */
export const daysAgo = (days: number) => inIndia.format(new Date(Date.now() - days * 86_400_000));

const timeInIndia = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
});
/** Date and time inputs work with "2027-01-31T18:30", again in Indian time. */
export const toDateTimeField = (at: Date) => `${inIndia.format(at)}T${timeInIndia.format(at)}`;
export const fromDateTimeField = (value: string) => `${value}:00+05:30`;

export const startOfDay = (day: string) => (day ? `${day}T00:00:00+05:30` : null);
export const endOfDay = (day: string) => (day ? `${day}T23:59:59+05:30` : null);
