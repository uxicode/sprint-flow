'use client';

import { useMemo } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
import type { VacationEntry } from '../../types';
import {
  VACATION_MAX_LANES,
  buildVacationWeeks,
  formatVacationRange,
  getMemberColor,
  isPartialDayType,
} from '../../utils/vacationCalendar';

const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

interface VacationMonthCalendarProps {
  month: dayjs.Dayjs;
  entries: VacationEntry[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}

export default function VacationMonthCalendar({ month, entries, selectedDate, onSelectDate }: VacationMonthCalendarProps) {
  const weeks = useMemo(() => buildVacationWeeks(month, entries), [month, entries]);
  const today = dayjs().format('YYYY-MM-DD');

  return (
    <div className="vacation-calendar" role="grid" aria-label={`${month.format('YYYY년 M월')} 휴가 달력`}>
      <div className="vacation-calendar__weekdays" role="row">
        {WEEKDAY_LABELS.map((label, index) => (
          <div
            key={label}
            role="columnheader"
            className={clsx('vacation-calendar__weekday', index === 5 && 'is-saturday', index === 6 && 'is-sunday')}
          >
            {label}
          </div>
        ))}
      </div>

      {weeks.map((week) => (
        <div
          key={week.days[0].format('YYYY-MM-DD')}
          className="vacation-calendar__week"
          role="row"
          style={{ gridTemplateRows: `28px repeat(${VACATION_MAX_LANES}, 24px) 20px` }}
        >
          {week.days.map((day, col) => {
            const dateStr = day.format('YYYY-MM-DD');
            return (
              <button
                key={dateStr}
                type="button"
                role="gridcell"
                className={clsx(
                  'vacation-calendar__day',
                  !day.isSame(month, 'month') && 'is-outside',
                  dateStr === today && 'is-today',
                  dateStr === selectedDate && 'is-selected',
                  col === 5 && 'is-saturday',
                  col === 6 && 'is-sunday',
                )}
                style={{ gridColumn: col + 1 }}
                onClick={() => onSelectDate(dateStr)}
                aria-label={`${day.format('M월 D일')} 휴가 보기`}
              >
                <span className="vacation-calendar__day-number">{day.date()}</span>
              </button>
            );
          })}

          {week.bars.map((bar) => {
            const color = getMemberColor(bar.entry.member);
            const isPartial = isPartialDayType(bar.entry.type);
            return (
              <div
                key={`${bar.entry.id}-${week.days[0].format('YYYYMMDD')}`}
                className={clsx(
                  'vacation-calendar__bar',
                  isPartial && 'is-partial',
                  bar.continuesBefore && 'continues-before',
                  bar.continuesAfter && 'continues-after',
                )}
                style={{
                  gridColumn: `${bar.startCol + 1} / span ${bar.span}`,
                  gridRow: bar.lane + 2,
                  ['--member-color' as string]: color,
                }}
                title={`${bar.entry.summary} · ${formatVacationRange(bar.entry)}`}
              >
                <span className="vacation-calendar__bar-name">{bar.entry.member}</span>
                <span className="vacation-calendar__bar-type">{bar.entry.type}</span>
              </div>
            );
          })}

          {week.hiddenCountByDay.map((count, col) =>
            count > 0 ? (
              <button
                key={`more-${col}`}
                type="button"
                className="vacation-calendar__more"
                style={{ gridColumn: col + 1, gridRow: VACATION_MAX_LANES + 2 }}
                onClick={() => onSelectDate(week.days[col].format('YYYY-MM-DD'))}
              >
                +{count}건 더보기
              </button>
            ) : null,
          )}
        </div>
      ))}
    </div>
  );
}
