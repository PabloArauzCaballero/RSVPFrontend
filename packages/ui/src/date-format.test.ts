import { describe, expect, it } from 'vitest';
import { formatClock, formatDay, formatWallClock, todayIn } from './date-format';

describe('E6 · a chosen day and time read as people say them, in the zone of nobody', () => {
  it('formats the day in es-BO and en-US without moving it with any zone', () => {
    expect(formatDay('2026-12-18', 'es-BO')).toBe('18 de diciembre de 2026');
    expect(formatDay('2026-12-18', 'en-US')).toBe('December 18, 2026');
    expect(formatDay('2026-01-01', 'es-BO')).toBe('1 de enero de 2026');
  });
  it('formats the time 24-hour in es-BO and 12-hour in en-US', () => {
    expect(formatClock('19:30', 'es-BO')).toBe('19:30');
    expect(formatClock('07:05', 'es-BO')).toBe('07:05');
    expect(formatClock('19:30', 'en-US').replace(/\s/g, ' ')).toBe('7:30 PM');
  });
  it('an empty or malformed value shows nothing (the placeholder)', () => {
    expect(formatDay('', 'es-BO')).toBe('');
    expect(formatDay('18/12/2026', 'es-BO')).toBe('');
    expect(formatClock('25:00', 'es-BO')).toBe('');
  });
  it('V50 · a wall-clock moment reads with the same day and clock as the fields, and an unreadable one only loses the «T»', () => {
    expect(formatWallClock('2026-12-10T18:00', 'es-BO')).toBe('10 de diciembre de 2026, 18:00');
    expect(formatWallClock('2026-12-10T18:00', 'en-US').replace(/\s/g, ' ')).toBe('December 10, 2026, 6:00 PM');
    expect(formatWallClock('2026-12-10T24:00', 'es-BO')).toBe('2026-12-10 24:00');
    expect(formatWallClock('no es fecha', 'es-BO')).toBe('no es fecha');
  });
  it('today is the day of the celebration zone, not the phone', () => {
    const lateInLaPaz = new Date('2026-12-19T03:30:00Z'); // 23:30 on the 18th in La Paz, already the 19th in UTC.
    expect(todayIn('America/La_Paz', lateInLaPaz)).toBe('2026-12-18');
    expect(todayIn('Europe/Madrid', lateInLaPaz)).toBe('2026-12-19');
  });
});
