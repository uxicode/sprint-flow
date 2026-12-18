import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import type { VacationEntry } from '../types';

export const VACATION_MAX_LANES = 4;

const MEMBER_COLORS = ['#38bdf8', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#fb923c', '#60a5fa', '#f87171', '#2dd4bf', '#c084fc'];

const PARTIAL_DAY_KEYWORDS = ['반차', '반반차', '유연근무', '건강검진'];

export interface VacationBar {
  entry: VacationEntry;
  startCol: number;
  span: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

export interface VacationWeek {
  days: dayjs.Dayjs[];
  bars: VacationBar[];
  hiddenCountByDay: number[];
}

export function getMemberColor(member: string): string {
  let hash = 0;
  for (let i = 0; i < member.length; i++) {
    hash = (hash * 31 + member.charCodeAt(i)) >>> 0;
  }
  return MEMBER_COLORS[hash % MEMBER_COLORS.length];
}

export function isPartialDayType(type: string): boolean {
  return PARTIAL_DAY_KEYWORDS.some((keyword) => type.includes(keyword));
}

/** 월요일 시작 기준, 해당 월을 모두 덮는 주 단위 그리드의 시작/종료일 */
export function getMonthGridRange(month: dayjs.Dayjs): { gridStart: dayjs.Dayjs; gridEnd: dayjs.Dayjs } {
  const firstOfMonth = month.startOf('month');
  const lastOfMonth = month.endOf('month').startOf('day');
  const startOffset = (firstOfMonth.day() + 6) % 7;
  const endOffset = 6 - ((lastOfMonth.day() + 6) % 7);
  return {
    gridStart: firstOfMonth.subtract(startOffset, 'day'),
    gridEnd: lastOfMonth.add(endOffset, 'day'),
  };
}

function layoutWeek(days: dayjs.Dayjs[], entries: VacationEntry[], maxLanes: number): VacationWeek {
  const weekStart = days[0].format('YYYY-MM-DD');
  const weekEnd = days[6].format('YYYY-MM-DD');

  const candidates = entries
    .filter((entry) => entry.startDate <= weekEnd && entry.endDate >= weekStart)
    .map((entry) => {
      const clampedStart = entry.startDate < weekStart ? weekStart : entry.startDate;
      const clampedEnd = entry.endDate > weekEnd ? weekEnd : entry.endDate;
      const startCol = dayjs(clampedStart).diff(days[0], 'day');
      const span = dayjs(clampedEnd).diff(dayjs(clampedStart), 'day') + 1;
      return {
        entry,
        startCol,
        span,
        continuesBefore: entry.startDate < weekStart,
        continuesAfter: entry.endDate > weekEnd,
      };
    })
    .sort((a, b) => a.startCol - b.startCol || b.span - a.span || a.entry.member.localeCompare(b.entry.member));

  const occupied: boolean[][] = [];
  const bars: VacationBar[] = [];
  const hiddenCountByDay = Array.from({ length: 7 }, () => 0);

  candidates.forEach((candidate) => {
    const cols = Array.from({ length: candidate.span }, (_, i) => candidate.startCol + i);
    let lane = occupied.findIndex((laneCols) => cols.every((col) => !laneCols[col]));
    if (lane === -1) {
      lane = occupied.length;
      occupied.push(Array.from({ length: 7 }, () => false));
    }

    if (lane >= maxLanes) {
      cols.forEach((col) => {
        hiddenCountByDay[col] += 1;
      });
      return;
    }

    cols.forEach((col) => {
      occupied[lane][col] = true;
    });
    bars.push({ ...candidate, lane });
  });

  return { days, bars, hiddenCountByDay };
}

export function buildVacationWeeks(
  month: dayjs.Dayjs,
  entries: VacationEntry[],
  maxLanes: number = VACATION_MAX_LANES,
): VacationWeek[] {
  const { gridStart, gridEnd } = getMonthGridRange(month);
  const weekCount = Math.floor(gridEnd.diff(gridStart, 'day') / 7) + 1;

  return Array.from({ length: weekCount }, (_, weekIndex) => {
    const days = Array.from({ length: 7 }, (_, dayIndex) => gridStart.add(weekIndex * 7 + dayIndex, 'day'));
    return layoutWeek(days, entries, maxLanes);
  });
}

/** 휴가 유형별 하루당 사용 일수. 반반차는 '반차'를 포함하므로 먼저 확인한다. */
export function getVacationDayWeight(type: string): number {
  if (type.includes('반반차')) return 0.25;
  if (type.includes('반차')) return 0.5;
  if (type.includes('유연근무')) return 0;
  return 1;
}

/** 조회 범위와 겹치는 평일(월~금) 수 × 유형별 가중치 */
export function countVacationDays(entry: VacationEntry, rangeStart: string, rangeEnd: string): number {
  const start = entry.startDate > rangeStart ? entry.startDate : rangeStart;
  const end = entry.endDate < rangeEnd ? entry.endDate : rangeEnd;
  if (start > end) return 0;

  let weekdays = 0;
  const last = dayjs(end);
  for (let day = dayjs(start); !day.isAfter(last, 'day'); day = day.add(1, 'day')) {
    const dow = day.day();
    if (dow !== 0 && dow !== 6) weekdays += 1;
  }
  return weekdays * getVacationDayWeight(entry.type);
}

export function formatDayCount(days: number): string {
  return `${Number(days.toFixed(2))}일`;
}

export function formatVacationRange(entry: VacationEntry): string {
  const start = dayjs(entry.startDate).locale('ko');
  if (entry.startDate === entry.endDate) return start.format('M/D(dd)');
  return `${start.format('M/D(dd)')} ~ ${dayjs(entry.endDate).locale('ko').format('M/D(dd)')}`;
}
