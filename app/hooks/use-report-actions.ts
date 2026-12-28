'use client';

import { useState } from 'react';
import dayjs from 'dayjs';
import { useQueryClient } from '@tanstack/react-query';
import { parseMarkdownToHtml } from '../utils/markdown';
import { buildWeeklyDownloadMarkdown } from '../utils/reportDownload';
import { applyWeeklyReportFilter } from '../utils/jira';
import { fetchScheduleBundle } from '../lib/jira-fetchers';
import { buildSimulatedPageLink, publishReportToConfluence } from '../lib/confluence-publisher';
import { buildWeeklyExcelPayload } from '../utils/weeklyExcelData';
import { queryKeys } from '../lib/query-keys';
import { useDashboardData } from './use-dashboard-data';
import {
  useTypedFilterStore,
  useTypedReportStore,
  useTypedSettingsStore,
  useTypedUiStore,
} from './typed-stores';
import type { ActiveTab, EpicSortOrder, Ticket, WeeklyReportTagFilters } from '../types';

const SCHEDULE_STALE_MS = 60_000;
const SIMULATED_PUBLISH_DELAY_MS = 800;

interface WeeklyReportOptions {
  searchKeyword?: string;
  tagFilters?: WeeklyReportTagFilters;
  epicSortOrder?: EpicSortOrder;
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function downloadBlob(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
}

export function useReportActions() {
  const [isPublishing, setIsPublishing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isCreatingExcel, setIsCreatingExcel] = useState(false);
  const queryClient = useQueryClient();
  const activeTab = useTypedUiStore((s) => s.activeTab);
  const setActiveTab = useTypedUiStore((s) => s.setActiveTab);
  const dailyReportMd = useTypedReportStore((s) => s.dailyReportMd);
  const weeklyReportMd = useTypedReportStore((s) => s.weeklyReportMd);
  const etcReportMd = useTypedReportStore((s) => s.etcReportMd);
  const vacationList = useTypedReportStore((s) => s.vacationList);
  const dateStart = useTypedFilterStore((s) => s.dateStart);
  const dateEnd = useTypedFilterStore((s) => s.dateEnd);
  const projectKey = useTypedFilterStore((s) => s.projectKey);
  const teamMembers = useTypedFilterStore((s) => s.teamMembers);
  const registeredMembers = useTypedSettingsStore((s) => s.registeredMembers);
  const url = useTypedSettingsStore((s) => s.url);
  const email = useTypedSettingsStore((s) => s.email);
  const token = useTypedSettingsStore((s) => s.token);
  const confluenceSpace = useTypedSettingsStore((s) => s.confluenceSpace);
  const confluenceParentId = useTypedSettingsStore((s) => s.confluenceParentId);
  const apiMode = useTypedSettingsStore((s) => s.apiMode);
  const { tickets, nextTickets } = useDashboardData();

  const handleTabChange = (tab: ActiveTab): void => {
    if (isDownloading || isCreatingExcel) return;
    setActiveTab(tab);
  };

  /** 화면에 보이는 보고서 본문. 보고서 탭이 아니면 null */
  const getActiveReportText = ({ searchKeyword, tagFilters, epicSortOrder }: WeeklyReportOptions): string | null => {
    switch (activeTab) {
      case 'tab-daily':
        return dailyReportMd;
      case 'tab-weekly':
        return applyWeeklyReportFilter(weeklyReportMd, searchKeyword || '', tagFilters, epicSortOrder);
      case 'tab-etc':
        return etcReportMd;
      default:
        return null;
    }
  };

  const getConfluenceTitle = (): string => {
    if (activeTab === 'tab-daily') return `📅 [일일업무] ${dayjs().format('YYYY.MM.DD')}`;
    const period = `${dayjs(dateStart).format('YYYY.MM.DD')} ~ ${dayjs(dateEnd).format('YYYY.MM.DD')}`;
    return activeTab === 'tab-weekly' ? `📊 [주간업무] ${period}` : `📌 [기타업무] ${period}`;
  };

  /** 진행률 계산용 누적 일정. 조회에 실패해도 보고서는 주간 티켓만으로 만들 수 있다. */
  const fetchScheduleTicketsOrEmpty = async (): Promise<Ticket[]> => {
    try {
      const filter = { projectKey, teamMembers };
      const { tickets: scheduleTickets } = await queryClient.fetchQuery({
        queryKey: queryKeys.schedule(filter),
        queryFn: () => fetchScheduleBundle({
          apiMode,
          credentials: { url, email, token },
          filter,
        }),
        staleTime: SCHEDULE_STALE_MS,
      });
      return scheduleTickets;
    } catch (err) {
      console.warn('일정 데이터 조회 실패, 주간 티켓 기준으로 진행률을 계산합니다.', err);
      return [];
    }
  };

  const handleCopyReport = (
    searchKeyword?: string,
    tagFilters?: WeeklyReportTagFilters,
    epicSortOrder?: EpicSortOrder
  ): void => {
    if (isDownloading) return;
    const txt = getActiveReportText({ searchKeyword, tagFilters, epicSortOrder });
    if (txt === null) {
      alert('복사할 마크다운 보고서 탭을 선택해 주세요.');
      return;
    }

    if (!txt) {
      alert('복사할 내용이 없습니다.');
      return;
    }

    navigator.clipboard.writeText(txt)
      .then(() => alert('마크다운 업무 보고서가 클립보드에 복사되었습니다.'))
      .catch(() => alert('클립보드 복사 중 에러가 발생했습니다.'));
  };

  const handleDownloadReport = async (
    searchKeyword?: string,
    tagFilters?: WeeklyReportTagFilters,
    epicSortOrder?: EpicSortOrder
  ): Promise<void> => {
    if (isDownloading) return;

    let txt = '';
    let name = '';
    if (activeTab === 'tab-daily') {
      txt = dailyReportMd;
      name = `Daily_Report_${dateStart}_to_${dateEnd}.md`;
    } else if (activeTab === 'tab-weekly') {
      setIsDownloading(true);
      try {
        const scheduleTickets = await fetchScheduleTicketsOrEmpty();
        txt = buildWeeklyDownloadMarkdown({
          weeklyReportMd,
          tickets,
          nextTickets,
          scheduleTickets,
          vacationList,
          dateStart,
          dateEnd,
          registeredMembers,
          searchKeyword,
          epicSortOrder,
          tagFilters,
        });
        name = `Weekly_Report_${dateStart}_to_${dateEnd}.md`;
      } finally {
        setIsDownloading(false);
      }
    } else if (activeTab === 'tab-etc') {
      txt = etcReportMd;
      name = `Other_Report_${dateStart}_to_${dateEnd}.md`;
    } else {
      alert('다운로드할 보고서 탭을 선택해 주세요.');
      return;
    }

    if (!txt) {
      alert('다운로드할 내용이 없습니다.');
      return;
    }

    const blob = new Blob([txt], { type: 'text/markdown;charset=utf-8;' });
    downloadBlob(blob, name);
  };

  const handleCreateWeeklyExcel = async (): Promise<void> => {
    if (isDownloading || isCreatingExcel) return;
    if (!tickets.length && !nextTickets.length) {
      alert('엑셀로 만들 주간 업무 데이터가 없습니다. 먼저 티켓을 조회해 주세요.');
      return;
    }

    setIsCreatingExcel(true);
    try {
      const response = await fetch('/api/weekly-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildWeeklyExcelPayload(tickets, nextTickets, dateStart, dateEnd)),
      });
      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
        throw new Error(errorBody.error || `엑셀 생성 실패 (${response.status})`);
      }
      downloadBlob(await response.blob(), `주간업무_${dateStart}_${dateEnd}.xlsx`);
    } catch (err: unknown) {
      alert(`[엑셀 만들기 실패]\n\n${toErrorMessage(err)}`);
    } finally {
      setIsCreatingExcel(false);
    }
  };

  const handlePublishConfluence = async (
    searchKeyword?: string,
    tagFilters?: WeeklyReportTagFilters,
    epicSortOrder?: EpicSortOrder
  ): Promise<void> => {
    if (isDownloading) return;
    const reportText = getActiveReportText({ searchKeyword, tagFilters, epicSortOrder });
    if (reportText === null) {
      alert('컨플루언스에 등록할 보고서 탭(일일, 주간 또는 기타)을 선택해 주세요.');
      return;
    }

    if (!reportText) {
      alert('등록할 보고서 내용이 없습니다. 먼저 티켓 가져오기를 수행해 주세요.');
      return;
    }

    if (!confluenceSpace.trim()) {
      alert('컨플루언스 등록을 위해 Space Key를 필터 설정창 옆 또는 설정 패널에 입력해 주세요.');
      return;
    }

    const reportTitle = getConfluenceTitle();
    const spaceKey = confluenceSpace.toUpperCase();
    setIsPublishing(true);

    if (!apiMode) {
      setTimeout(() => {
        const fakeLink = buildSimulatedPageLink(url, spaceKey);
        alert(`[컨플루언스 등록 시뮬레이션 성공]\n\n등록 공간: ${spaceKey}\n문서 제목: ${reportTitle}\n\n등록된 임시 링크 (새 창에서 열기):\n${fakeLink}`);
        window.open(fakeLink, '_blank');
        setIsPublishing(false);
      }, SIMULATED_PUBLISH_DELAY_MS);
      return;
    }

    try {
      const docLink = await publishReportToConfluence({
        url,
        email,
        token,
        spaceKey,
        parentId: confluenceParentId,
        title: reportTitle,
        markdown: reportText,
      });
      alert(`[컨플루언스 등록 완료]\n\n문서가 성공적으로 발행되었습니다!\n\n확인 주소:\n${docLink}`);
      window.open(docLink, '_blank');
    } catch (err: unknown) {
      alert(`[컨플루언스 등록 실패]\n\n오류: ${toErrorMessage(err)}\n\nURL 설정이나 공간(Space) 권한이 올바른지 확인해 주세요.`);
    } finally {
      setIsPublishing(false);
    }
  };

  return {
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
    isPublishing,
    isDownloading,
    isCreatingExcel,
  };
}
