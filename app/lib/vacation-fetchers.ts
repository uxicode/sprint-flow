import dayjs from 'dayjs';
import { fetchCalendarEvents } from '../utils/calendarApi';
import { getLocalDateStr, parseVacationEvent } from '../utils/jira';
import type {
  CalendarEvent,
  CalendarMeta,
  FetchMonthVacationsParams,
  MonthVacationBundle,
  VacationEntry,
} from '../types';

const MOCK_MEMBERS = ['홍길동', '이영희', '김철수'];
const MOCK_PATTERNS: Array<{ offset: number; length: number; type: string }> = [
  { offset: 3, length: 1, type: '연차' },
  { offset: 9, length: 3, type: '휴가' },
  { offset: 16, length: 1, type: '오후반차' },
  { offset: 22, length: 2, type: '연차' },
];

/** 캘린더 이벤트의 종료일(포함)을 YYYY-MM-DD로 계산. 종일 이벤트의 end.date는 다음날이므로 하루를 뺀다. */
function getInclusiveEndDate(evt: CalendarEvent, startDate: string): string {
  if (evt.end?.date) {
    const end = dayjs(evt.end.date).subtract(1, 'day').format('YYYY-MM-DD');
    return end < startDate ? startDate : end;
  }
  const end = getLocalDateStr(evt.end);
  return end && end >= startDate ? end : startDate;
}

export function toVacationEntries(events: CalendarEvent[], registeredMembers: string[]): VacationEntry[] {
  const entries: VacationEntry[] = [];
  events.forEach((evt, index) => {
    const { isVacation, name, matchedWord } = parseVacationEvent(evt.summary || '');
    if (!isVacation || !name) return;
    if (registeredMembers.length > 0 && !registeredMembers.includes(name)) return;

    const startDate = getLocalDateStr(evt.start);
    if (!startDate) return;

    entries.push({
      id: `${name}-${startDate}-${index}`,
      member: name,
      type: matchedWord,
      startDate,
      endDate: getInclusiveEndDate(evt, startDate),
      summary: evt.summary || '',
    });
  });

  return entries.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.member.localeCompare(b.member));
}

function buildMockEntries(rangeStart: string, registeredMembers: string[]): VacationEntry[] {
  const members = registeredMembers.length > 0 ? registeredMembers.slice(0, 4) : MOCK_MEMBERS;
  const base = dayjs(rangeStart).add(7, 'day').startOf('month');
  return MOCK_PATTERNS.map((pattern, index) => {
    const member = members[index % members.length];
    const startDate = base.add(pattern.offset, 'day').format('YYYY-MM-DD');
    const endDate = base.add(pattern.offset + pattern.length - 1, 'day').format('YYYY-MM-DD');
    return {
      id: `mock-${member}-${startDate}`,
      member,
      type: pattern.type,
      startDate,
      endDate,
      summary: `${member} ${pattern.type}`,
    };
  });
}

export async function fetchMonthVacations({
  apiMode,
  calendar,
  rangeStart,
  rangeEnd,
  registeredMembers,
}: FetchMonthVacationsParams): Promise<MonthVacationBundle> {
  if (!apiMode) {
    return { entries: buildMockEntries(rangeStart, registeredMembers), calendarMeta: null };
  }

  const result = await fetchCalendarEvents({
    calId: calendar.calendarId,
    start: rangeStart,
    end: rangeEnd,
    accessToken: calendar.accessToken,
    refreshToken: calendar.refreshToken,
    clientId: calendar.clientId,
    clientSecret: calendar.clientSecret,
  });

  if (result.error) {
    const calendarMeta: CalendarMeta = { error: result.error, needReauth: result.needReauth };
    return { entries: [], calendarMeta };
  }

  return {
    entries: toVacationEntries(result.items, registeredMembers),
    calendarMeta: result.newAccessToken ? { newAccessToken: result.newAccessToken } : null,
  };
}
