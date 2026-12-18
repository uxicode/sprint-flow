'use client';

import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchMonthVacations } from '../lib/vacation-fetchers';
import { queryKeys } from '../lib/query-keys';
import { applyCalendarMeta } from './use-dashboard-data';
import { useTypedSettingsStore, useTypedUiStore } from './typed-stores';
import type { VacationEntry } from '../types';

interface UseVacationDataResult {
  entries: VacationEntry[];
  isLoading: boolean;
  isFetching: boolean;
  errorMessage: string;
  isApiMode: boolean;
  refetch: () => void;
}

export function useVacationData(rangeStart: string, rangeEnd: string): UseVacationDataResult {
  const isConfigLoaded = useTypedUiStore((s) => s.isConfigLoaded);
  const activeTab = useTypedUiStore((s) => s.activeTab);
  const apiMode = useTypedSettingsStore((s) => s.apiMode);
  const calendarId = useTypedSettingsStore((s) => s.calendarId);
  const calendarClientId = useTypedSettingsStore((s) => s.calendarClientId);
  const calendarClientSecret = useTypedSettingsStore((s) => s.calendarClientSecret);
  const calendarAccessToken = useTypedSettingsStore((s) => s.calendarAccessToken);
  const calendarRefreshToken = useTypedSettingsStore((s) => s.calendarRefreshToken);
  const registeredMembers = useTypedSettingsStore((s) => s.registeredMembers);

  const range = useMemo(
    () => ({ rangeStart, rangeEnd, registeredMembers }),
    [rangeStart, rangeEnd, registeredMembers],
  );

  const query = useQuery({
    queryKey: [...queryKeys.vacationMonth(range), apiMode] as const,
    queryFn: () =>
      fetchMonthVacations({
        apiMode,
        calendar: {
          calendarId,
          clientId: calendarClientId,
          clientSecret: calendarClientSecret,
          accessToken: calendarAccessToken,
          refreshToken: calendarRefreshToken,
        },
        rangeStart,
        rangeEnd,
        registeredMembers,
      }),
    enabled: isConfigLoaded && activeTab === 'tab-vacation' && !!rangeStart && !!rangeEnd,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!query.data) return;
    applyCalendarMeta(query.data.calendarMeta);
  }, [query.data]);

  const queryError = query.error instanceof Error ? query.error.message : query.error ? String(query.error) : '';

  return {
    entries: query.data?.entries ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    errorMessage: query.data?.calendarMeta?.error ?? queryError,
    isApiMode: apiMode,
    refetch: () => {
      void query.refetch();
    },
  };
}
