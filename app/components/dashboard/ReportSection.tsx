import { useState, useEffect } from 'react';
import TabButton from '../common/TabButton';
import TabPanel from '../common/TabPanel';
import ReportTabActions from './ReportTabActions';
import MarkdownReportView from './MarkdownReportView';
import TicketTable from './TicketTable';
import ScheduleTab from '../schedule/ScheduleTab';
import VacationTab from '../vacation/VacationTab';
import StatsSection from './StatsSection';
import ReportBusyOverlay from './ReportBusyOverlay';
import WeeklyFilterControls from './WeeklyFilterControls';
import { useTypedUiStore } from '../../hooks/typed-stores';
import { useWeeklyReportFilters } from '../../hooks/use-weekly-report-filters';
import { useReportActions } from '../../hooks/use-report-actions';
import { applyWeeklyReportFilter } from '../../utils/jira';
import type { ActiveTab } from '../../types';

const REPORT_SECTION_COLLAPSED_KEY = 'sprintflow_report_section_collapsed';

const REPORT_TABS: { id: ActiveTab; label: string }[] = [
  { id: 'tab-daily', label: '일일 업무' },
  { id: 'tab-weekly', label: '주간 업무' },
  { id: 'tab-etc', label: '기타 업무' },
  { id: 'tab-raw', label: '조회된 티켓 목록' },
  { id: 'tab-schedule', label: '🗓️ 일정관리' },
  { id: 'tab-stats', label: '📊 티켓 상태 분포' },
  { id: 'tab-vacation', label: '🏝️ 휴가 일정' },
];

export default function ReportSection() {
  const weeklyFilters = useWeeklyReportFilters();
  const { searchKeyword, tagFilters, epicSortOrder } = weeklyFilters;

  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(REPORT_SECTION_COLLAPSED_KEY) === 'true';
    }
    return false;
  });

  const isTodoPanelOpen = useTypedUiStore((s) => s.isTodoPanelOpen);
  const {
    activeTab,
    handleTabChange,
    dailyReportMd,
    weeklyReportMd,
    etcReportMd,
    tickets,
    parseMarkdownToHtml,
    handleCopyReport,
    handleDownloadReport,
    handlePublishConfluence,
    handleCreateWeeklyExcel,
    isDownloading,
    isCreatingExcel,
  } = useReportActions();

  const isBusy = isDownloading || isCreatingExcel;

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem(REPORT_SECTION_COLLAPSED_KEY, String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isBusy) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isBusy]);

  const processedWeeklyMd = applyWeeklyReportFilter(weeklyReportMd, searchKeyword, tagFilters, epicSortOrder);

  // Todo 패널이 열려 있는 동안에는 보고서 영역을 숨긴다 (진행 중인 상태 유지를 위해 언마운트하지 않음)
  if (isTodoPanelOpen) return null;

  return (
    <section className={`report-section card ${isCollapsed ? 'collapsed' : ''}`}>
      {isBusy && <ReportBusyOverlay isCreatingExcel={isCreatingExcel} />}

      <div className="report-tabs-header">
        <div className="tabs">
          {REPORT_TABS.map(({ id, label }) => (
            <TabButton key={id} isActive={activeTab === id} onClick={() => handleTabChange(id)} disabled={isBusy}>
              {label}
            </TabButton>
          ))}
        </div>
        <div className="report-header-actions">
          <ReportTabActions
            onCopy={() => handleCopyReport(searchKeyword, tagFilters, epicSortOrder)}
            onDownload={() => handleDownloadReport(searchKeyword, tagFilters, epicSortOrder)}
            onPublishConfluence={() => handlePublishConfluence(searchKeyword, tagFilters, epicSortOrder)}
            disabled={isBusy}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm report-toggle-btn"
            onClick={handleToggleCollapse}
            aria-label={isCollapsed ? '보고서 영역 펼치기' : '보고서 영역 접기'}
            title={isCollapsed ? '보고서 영역 펼치기' : '보고서 영역 접기'}
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`toggle-icon ${isCollapsed ? 'collapsed' : ''}`}
            >
              <polyline points="6 9 12 15 18 9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <>
          {activeTab === 'tab-weekly' && (
            <WeeklyFilterControls
              filters={weeklyFilters}
              onCreateExcel={handleCreateWeeklyExcel}
              isBusy={isBusy}
            />
          )}

          <div className="tab-content-container">
            <TabPanel isActive={activeTab === 'tab-daily'}>
              <MarkdownReportView html={parseMarkdownToHtml(dailyReportMd)} />
            </TabPanel>
            <TabPanel isActive={activeTab === 'tab-weekly'}>
              <MarkdownReportView html={parseMarkdownToHtml(processedWeeklyMd)} />
            </TabPanel>
            <TabPanel isActive={activeTab === 'tab-etc'}>
              <MarkdownReportView html={parseMarkdownToHtml(etcReportMd)} />
            </TabPanel>
            <TabPanel isActive={activeTab === 'tab-raw'}>
              <TicketTable tickets={tickets} />
            </TabPanel>
            <TabPanel isActive={activeTab === 'tab-schedule'}>
              <ScheduleTab />
            </TabPanel>
            <TabPanel isActive={activeTab === 'tab-stats'}>
              <StatsSection />
            </TabPanel>
            <TabPanel isActive={activeTab === 'tab-vacation'}>
              <VacationTab />
            </TabPanel>
          </div>
        </>
      )}
    </section>
  );
}
