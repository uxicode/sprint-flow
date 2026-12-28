'use client';

import { useState } from 'react';
import type { EpicSortOrder, WeeklyReportTagFilters } from '../types';

const SEARCH_KEYWORD_STORAGE_KEY = 'sprintflow_epic_search_keyword';
const TAG_FILTERS_STORAGE_KEY = 'sprintflow_weekly_tag_filters';
const EPIC_SORT_ORDER_STORAGE_KEY = 'sprintflow_epic_sort_order';
const DEFAULT_EPIC_SORT_ORDER: EpicSortOrder = 'latest';

const buildTagFilters = (isHidden: boolean): Required<WeeklyReportTagFilters> => ({
  hideSummaryOverview: isHidden,
  hideMetricsTable: isHidden,
  hideEpicSummaryTable: isHidden,
  hideTicketNumber: isHidden,
  hidePosition: isHidden,
  hideDueDate: isHidden,
  hideAssignee: isHidden,
  hideIcon: isHidden,
});

const TAG_FILTER_KEYS = Object.keys(buildTagFilters(false)) as (keyof WeeklyReportTagFilters)[];

function readStorage(key: string): string | null {
  return typeof window === 'undefined' ? null : localStorage.getItem(key);
}

function loadTagFilters(): WeeklyReportTagFilters {
  const saved = readStorage(TAG_FILTERS_STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error('태그 필터 설정 로드 실패:', e);
    }
  }
  return buildTagFilters(false);
}

/** 주간 보고서의 검색어·정렬·항목 숨김 상태. 새로고침해도 유지되도록 localStorage에 저장한다. */
export function useWeeklyReportFilters() {
  const [searchKeyword, setSearchKeyword] = useState(() => readStorage(SEARCH_KEYWORD_STORAGE_KEY) || '');
  const [tagFilters, setTagFilters] = useState(loadTagFilters);
  const [epicSortOrder, setEpicSortOrder] = useState<EpicSortOrder>(
    () => (readStorage(EPIC_SORT_ORDER_STORAGE_KEY) as EpicSortOrder) || DEFAULT_EPIC_SORT_ORDER,
  );

  const isAllTagFiltersSelected = TAG_FILTER_KEYS.every((key) => Boolean(tagFilters[key]));

  const saveTagFilters = (next: WeeklyReportTagFilters) => {
    setTagFilters(next);
    localStorage.setItem(TAG_FILTERS_STORAGE_KEY, JSON.stringify(next));
  };

  return {
    searchKeyword,
    tagFilters,
    epicSortOrder,
    isAllTagFiltersSelected,
    changeKeyword: (value: string) => {
      setSearchKeyword(value);
      localStorage.setItem(SEARCH_KEYWORD_STORAGE_KEY, value);
    },
    clearKeyword: () => {
      setSearchKeyword('');
      localStorage.removeItem(SEARCH_KEYWORD_STORAGE_KEY);
    },
    changeEpicSortOrder: (value: EpicSortOrder) => {
      setEpicSortOrder(value);
      localStorage.setItem(EPIC_SORT_ORDER_STORAGE_KEY, value);
    },
    toggleTagFilter: (key: keyof WeeklyReportTagFilters) => saveTagFilters({ ...tagFilters, [key]: !tagFilters[key] }),
    toggleAllTagFilters: () => saveTagFilters(buildTagFilters(!isAllTagFiltersSelected)),
  };
}

export type WeeklyReportFilters = ReturnType<typeof useWeeklyReportFilters>;
