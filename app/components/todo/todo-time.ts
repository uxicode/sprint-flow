export const HOUR_HEIGHT = 52; // 1시간당 52px
export const HOURS_PER_DAY = 24;
export const SLOT_HOURS = 0.25; // 일정 최소 단위 15분
export const DEFAULT_START_HOUR = 9;
export const DEFAULT_END_HOUR = 10;

export type DragType = 'move' | 'resize-top' | 'resize-bottom';

export interface HourRange {
  startHour: number;
  endHour: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

export function formatHourLabel(h: number): string {
  if (h === 0) return '오전 12시';
  if (h === 12) return '오후 12시';
  if (h < 12) return `오전 ${h}시`;
  return `오후 ${h - 12}시`;
}

function toClockParts(h: number) {
  const totalMinutes = Math.round(h * 60);
  const hour24 = Math.floor(totalMinutes / 60) % HOURS_PER_DAY;
  return {
    period: hour24 < 12 ? '오전' : '오후',
    displayHour: hour24 % 12 || 12,
    minutes: totalMinutes % 60,
  };
}

const padMinutes = (minutes: number): string => minutes.toString().padStart(2, '0');

export function formatSelectOptionLabel(h: number): string {
  const { period, displayHour, minutes } = toClockParts(h);
  return `${period} ${displayHour}:${padMinutes(minutes)}`;
}

function formatTime(h: number): string {
  const { period, displayHour, minutes } = toClockParts(h);
  return `${period} ${displayHour}${minutes > 0 ? `:${padMinutes(minutes)}` : ''}`;
}

export function formatTimeRange(startHour: number, endHour: number): string {
  return `${formatTime(startHour)} ~ ${formatTime(endHour)}`;
}

/** 드래그한 픽셀만큼 옮긴 시간 범위. 15분 단위로 맞추고 하루를 벗어나지 않게 한다. */
export function getDraggedRange(type: DragType, { startHour, endHour }: HourRange, deltaY: number): HourRange {
  const deltaHours = Math.round(deltaY / HOUR_HEIGHT / SLOT_HOURS) * SLOT_HOURS;

  switch (type) {
    case 'move': {
      const duration = endHour - startHour;
      const movedStart = clamp(startHour + deltaHours, 0, HOURS_PER_DAY - duration);
      return { startHour: movedStart, endHour: movedStart + duration };
    }
    case 'resize-top':
      return { startHour: clamp(startHour + deltaHours, 0, endHour - SLOT_HOURS), endHour };
    case 'resize-bottom':
      return { startHour, endHour: clamp(endHour + deltaHours, startHour + SLOT_HOURS, HOURS_PER_DAY) };
  }
}
