import type { WeeklyReportFilters } from '../../hooks/use-weekly-report-filters';
import type { EpicSortOrder, WeeklyReportTagFilters } from '../../types';

const EPIC_SORT_OPTIONS: { value: EpicSortOrder; label: string }[] = [
  { value: 'latest', label: '🕒 최신 수정일순' },
  { value: 'name_asc', label: '🔤 에픽 이름순' },
  { value: 'progress_desc', label: '📈 진행률 높은순' },
  { value: 'progress_asc', label: '📉 진행률 낮은순' },
  { value: 'due_date_asc', label: '📅 마감일 임박순' },
  { value: 'due_date_desc', label: '📅 마감일 여유순' },
];

const TAG_CHIPS: { key: keyof WeeklyReportTagFilters; icon: string; label: string; title: string }[] = [
  {
    key: 'hideSummaryOverview',
    icon: '🗓️',
    label: '1. 요약 개요',
    title: "활성화 시 '1. 보고서 요약 개요' 섹션을 주간 보고서에서 숨깁니다",
  },
  {
    key: 'hideMetricsTable',
    icon: '📈',
    label: '2. 메트릭스',
    title: "활성화 시 '2. 이번 주 진행 상태 메트릭스' 섹션을 주간 보고서에서 숨깁니다",
  },
  {
    key: 'hideEpicSummaryTable',
    icon: '📊',
    label: '에픽별 현황',
    title: "활성화 시 '에픽별 진행 현황' 표 섹션을 주간 보고서에서 숨깁니다",
  },
  {
    key: 'hideTicketNumber',
    icon: '🎟️',
    label: '티켓넘버',
    title: '활성화 시 티켓넘버(예: DI26-625:)를 텍스트에서 숨깁니다',
  },
  {
    key: 'hidePosition',
    icon: '💻',
    label: '포지션',
    title: '활성화 시 포지션(예: (FE))을 텍스트에서 숨깁니다',
  },
  {
    key: 'hideDueDate',
    icon: '📅',
    label: '기한',
    title: '활성화 시 기한 및 갱신일을 텍스트에서 숨깁니다',
  },
  {
    key: 'hideAssignee',
    icon: '👤',
    label: '담당자',
    title: '활성화 시 담당자를 텍스트에서 숨깁니다',
  },
  {
    key: 'hideIcon',
    icon: '🎯',
    label: '아이콘',
    title: '활성화 시 티켓 앞의 상태 아이콘(✅, 🔄, ⏱️ 등)을 숨깁니다',
  },
];

interface WeeklyFilterControlsProps {
  filters: WeeklyReportFilters;
  onCreateExcel: () => void;
  isBusy: boolean;
}

export default function WeeklyFilterControls({ filters, onCreateExcel, isBusy }: WeeklyFilterControlsProps) {
  const {
    searchKeyword,
    tagFilters,
    epicSortOrder,
    isAllTagFiltersSelected,
    changeKeyword,
    clearKeyword,
    changeEpicSortOrder,
    toggleTagFilter,
    toggleAllTagFilters,
  } = filters;

  return (
    <div className="weekly-filter-controls">
      <div className="epic-filter-controls-row">
        <div className="epic-search-input-wrapper">
          <span className="epic-search-icon" aria-hidden="true">🔍</span>
          <input
            type="text"
            className="epic-search-input"
            placeholder="에픽 검색어 입력 (콤마(,)로 여러 검색어 구별 가능. 예: [관리자] 솔라시도, 대시보드)"
            value={searchKeyword}
            onChange={(e) => changeKeyword(e.target.value)}
            aria-label="에픽 검색어 필터"
          />
          {searchKeyword && (
            <button
              type="button"
              className="epic-search-clear-btn"
              onClick={clearKeyword}
              aria-label="검색어 초기화"
            >
              ✕
            </button>
          )}
        </div>

        <div className="epic-sort-select-wrapper">
          <span className="epic-sort-icon" aria-hidden="true">📊</span>
          <select
            className="epic-sort-select"
            value={epicSortOrder}
            onChange={(e) => changeEpicSortOrder(e.target.value as EpicSortOrder)}
            aria-label="에픽 정렬 순서 필터"
            title="에픽별 진행 현황 리스트 정렬 순서"
          >
            {EPIC_SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="weekly-excel-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={isBusy}
          onClick={onCreateExcel}
          title="전주 진척사항과 금주 예정사항을 복사해 붙여넣을 수 있는 엑셀 파일로 내려받습니다"
        >
          엑셀 시트 만들기
        </button>
      </div>

      {/* 태그 칩(Chip) 필터 영역 */}
      <div className="tag-filter-chips-container">
        <span className="tag-filter-chips-title">🏷️ 항목 숨김 필터:</span>
        <div className="tag-chips-group">
          <button
            type="button"
            className={`tag-chip ${isAllTagFiltersSelected ? 'active' : ''}`}
            onClick={toggleAllTagFilters}
            title={isAllTagFiltersSelected ? '모든 항목 숨김 필터를 해제합니다' : '모든 항목 숨김 필터를 선택합니다'}
          >
            <span className="chip-icon">✨</span>
            <span>{isAllTagFiltersSelected ? '전체 해제' : '모두 선택'}</span>
            {isAllTagFiltersSelected && <span className="chip-badge">전체</span>}
          </button>

          {TAG_CHIPS.map(({ key, icon, label, title }) => (
            <button
              key={key}
              type="button"
              className={`tag-chip ${tagFilters[key] ? 'active' : ''}`}
              onClick={() => toggleTagFilter(key)}
              title={title}
            >
              <span className="chip-icon">{icon}</span>
              <span>{label}</span>
              {tagFilters[key] && <span className="chip-badge">숨김</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
