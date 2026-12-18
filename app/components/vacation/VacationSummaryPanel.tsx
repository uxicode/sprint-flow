'use client';

import { useMemo } from 'react';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import type { VacationEntry } from '../../types';
import { countVacationDays, formatDayCount, formatVacationRange, getMemberColor } from '../../utils/vacationCalendar';

interface VacationSummaryPanelProps {
  month: dayjs.Dayjs;
  entries: VacationEntry[];
  selectedDate: string | null;
  onClearSelectedDate: () => void;
}

interface MemberGroup {
  member: string;
  items: VacationEntry[];
  totalDays: number;
}

function groupByMember(entries: VacationEntry[], rangeStart: string, rangeEnd: string): MemberGroup[] {
  const map = new Map<string, VacationEntry[]>();
  entries.forEach((entry) => {
    const list = map.get(entry.member) ?? [];
    list.push(entry);
    map.set(entry.member, list);
  });
  return Array.from(map.entries())
    .map(([member, items]) => ({
      member,
      items,
      totalDays: items.reduce((sum, item) => sum + countVacationDays(item, rangeStart, rangeEnd), 0),
    }))
    .sort((a, b) => a.member.localeCompare(b.member, 'ko'));
}

export default function VacationSummaryPanel({ month, entries, selectedDate, onClearSelectedDate }: VacationSummaryPanelProps) {
  const groups = useMemo(() => {
    const rangeStart = selectedDate ?? month.startOf('month').format('YYYY-MM-DD');
    const rangeEnd = selectedDate ?? month.endOf('month').format('YYYY-MM-DD');
    return groupByMember(
      entries.filter((e) => e.startDate <= rangeEnd && e.endDate >= rangeStart),
      rangeStart,
      rangeEnd,
    );
  }, [entries, month, selectedDate]);

  const title = selectedDate
    ? `${dayjs(selectedDate).locale('ko').format('M월 D일 (dd)')} 휴가자`
    : `${month.format('M월')} 멤버별 휴가`;

  return (
    <aside className="vacation-summary">
      <div className="vacation-summary__header">
        <h4 className="vacation-summary__title">{title}</h4>
        {selectedDate && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClearSelectedDate}>
            월 전체 보기
          </button>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="vacation-summary__empty">{selectedDate ? '이 날 휴가자가 없습니다.' : '이번 달 등록된 휴가가 없습니다.'}</p>
      ) : (
        <ul className="vacation-summary__list">
          {groups.map((group) => (
            <li key={group.member} className="vacation-summary__member">
              <div className="vacation-summary__member-head">
                <span className="vacation-summary__dot" style={{ backgroundColor: getMemberColor(group.member) }} />
                <span className="vacation-summary__member-name">{group.member}</span>
                <span className="vacation-summary__count">
                  {group.items.length}건 · <strong className="vacation-summary__days">{formatDayCount(group.totalDays)}</strong>
                </span>
              </div>
              <ul className="vacation-summary__items">
                {group.items.map((item) => (
                  <li key={item.id} className="vacation-summary__item">
                    <span className="vacation-summary__type">{item.type}</span>
                    <span className="vacation-summary__range">{formatVacationRange(item)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
