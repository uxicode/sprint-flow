'use client';

import { useAnalyticsData } from './use-analytics-data';
import { useTypedFilterStore } from './typed-stores';

export function useStatsActions() {
  const analyticsProjectKey = useTypedFilterStore((s) => s.analyticsProjectKey);
  const analyticsTeamMembers = useTypedFilterStore((s) => s.analyticsTeamMembers);
  const analyticsDateStart = useTypedFilterStore((s) => s.analyticsDateStart);
  const analyticsDateEnd = useTypedFilterStore((s) => s.analyticsDateEnd);
  const setAnalyticsProjectKey = useTypedFilterStore((s) => s.setAnalyticsProjectKey);
  const setAnalyticsTeamMembers = useTypedFilterStore((s) => s.setAnalyticsTeamMembers);
  const setAnalyticsDateStart = useTypedFilterStore((s) => s.setAnalyticsDateStart);
  const setAnalyticsDateEnd = useTypedFilterStore((s) => s.setAnalyticsDateEnd);
  const { analyticsTickets, isAnalyticsLoading, refetchAnalytics } = useAnalyticsData();

  return {
    analyticsTickets,
    analyticsProjectKey,
    setAnalyticsProjectKey,
    analyticsTeamMembers,
    setAnalyticsTeamMembers,
    analyticsDateStart,
    setAnalyticsDateStart,
    analyticsDateEnd,
    setAnalyticsDateEnd,
    handleFetchAnalyticsTickets: refetchAnalytics,
    isAnalyticsLoading,
  };
}
