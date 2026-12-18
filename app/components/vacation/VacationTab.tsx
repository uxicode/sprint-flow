'use client';

import { useCallback, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import VacationMonthCalendar from './VacationMonthCalendar';
import VacationSummaryPanel from './VacationSummaryPanel';
import { useVacationData } from '../../hooks/use-vacation-data';
import { getMonthGridRange } from '../../utils/vacationCalendar';

export default function VacationTab() {
  const [month, setMonth] = useState(() => dayjs().startOf('month'));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { rangeStart, rangeEnd } = useMemo(() => {
    const { gridStart, gridEnd } = getMonthGridRange(month);
    return { rangeStart: gridStart.format('YYYY-MM-DD'), rangeEnd: gridEnd.format('YYYY-MM-DD') };
  }, [month]);

  const { entries, isLoading, isFetching, errorMessage, isApiMode, refetch } = useVacationData(rangeStart, rangeEnd);

  const changeMonth = useCallback((next: dayjs.Dayjs) => {
    setMonth(next);
    setSelectedDate(null);
  }, []);

  const handleSelectDate = useCallback((date: string) => {
    setSelectedDate((prev) => (prev === date ? null : date));
  }, []);

  return (
    <div className="vacation-tab">
      <div className="vacation-tab__toolbar">
        <div className="vacation-tab__nav">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => changeMonth(dayjs().startOf('month'))}>
            오늘
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => changeMonth(month.subtract(1, 'month'))}
            aria-label="이전 달"
          >
            ‹
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => changeMonth(month.add(1, 'month'))}
            aria-label="다음 달"
          >
            ›
          </button>
          <h3 className="vacation-tab__title">{month.format('YYYY년 M월')}</h3>
          {isFetching && <span className="vacation-tab__loading">불러오는 중...</span>}
        </div>
        <div className="vacation-tab__meta">
          <span className="vacation-tab__source">
            {isApiMode ? '구글 캘린더 연동 (읽기 전용)' : '시뮬레이션 데이터'}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={refetch} disabled={isFetching}>
            새로고침
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="vacation-tab__error" role="alert">
          캘린더를 불러오지 못했습니다: {errorMessage}
        </div>
      )}

      <div className="vacation-tab__body">
        {isLoading ? (
          <div className="vacation-tab__placeholder">
            <div className="analytics-spinner" />
          </div>
        ) : (
          <VacationMonthCalendar
            month={month}
            entries={entries}
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
          />
        )}
        <VacationSummaryPanel
          month={month}
          entries={entries}
          selectedDate={selectedDate}
          onClearSelectedDate={() => setSelectedDate(null)}
        />
      </div>
    </div>
  );
}
