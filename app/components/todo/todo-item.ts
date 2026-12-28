import type { TodoItem } from '../../types';
import { clamp, DEFAULT_END_HOUR, DEFAULT_START_HOUR, HOURS_PER_DAY, SLOT_HOURS } from './todo-time';

export const DEFAULT_COLOR = '#3b82f6'; // blue accent ('할 일' 기본)
export const CATEGORY_COLORS: Record<string, string> = {
  '할 일': '#3b82f6',
  '일정': '#0d9488',
};

export type TodoDraft = Partial<TodoItem>;

export const getDisplayTitle = (item: TodoDraft): string => item.title?.trim() || '(제목 없음)';

export function getEventColor(item: TodoDraft, fallbackCategory: string): string {
  return item.color || CATEGORY_COLORS[item.category || fallbackCategory] || DEFAULT_COLOR;
}

export function createDraft(date: string, startHour: number): TodoDraft {
  return {
    id: '',
    title: '',
    date,
    startHour,
    endHour: Math.min(startHour + 1, HOURS_PER_DAY),
    category: '할 일',
    color: CATEGORY_COLORS['할 일'],
    notes: '',
    location: '',
  };
}

/** 편집 중인 값의 빈 항목을 채우고 시간 범위를 하루 안으로 맞춰 저장할 일정을 만든다. */
export function buildItemFromDraft(draft: TodoDraft, fallbackDate: string): TodoItem {
  const startHour = clamp(draft.startHour ?? DEFAULT_START_HOUR, 0, HOURS_PER_DAY - SLOT_HOURS);
  const endHour = clamp(draft.endHour ?? DEFAULT_END_HOUR, startHour + SLOT_HOURS, HOURS_PER_DAY);

  return {
    id: draft.id || `todo-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    title: draft.title?.trim() ?? '',
    date: draft.date || fallbackDate,
    startHour,
    endHour,
    category: draft.category || '할 일',
    color: getEventColor(draft, '할 일'),
    notes: draft.notes || '',
    location: draft.location || '',
  };
}
