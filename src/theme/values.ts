export const usd = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const time = (t: number) =>
  new Date(t * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const range = (start?: number) => (start === undefined ? '—' : time(start) + '–' + time(start + 900));
export const countdown = (n?: number) =>
  n === undefined ? '—' : String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
export type Dialog = 'help' | 'wallet' | 'notifications' | 'settings' | 'payout' | 'profit';
