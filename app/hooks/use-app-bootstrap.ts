'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { resolveAppSettings } from '../utils/resolveAppSettings';
import { exchangeCalendarOAuthCode, fetchAppConfig } from '../lib/jira-fetchers';
import {
  getTypedFilterStore,
  getTypedSettingsStore,
  getTypedUiStore,
  useTypedUiStore,
} from './typed-stores';
import type { AppConfig, ConnectionStatus, LocalSettings, ResolvedSettings } from '../types';

const DEFAULT_PROJECT_KEY = 'DI26';

/** 저장된 값이 없거나 손상됐으면 null */
function readStoredJson<T>(key: string, errorMessage: string): T | null {
  const saved = localStorage.getItem(key);
  if (!saved) return null;
  try {
    return JSON.parse(saved) as T;
  } catch (err: unknown) {
    console.error(errorMessage, err);
    return null;
  }
}

function readJiraSettings() {
  const saved = readStoredJson<Partial<LocalSettings>>(
    'workflow_jira_settings',
    '설정을 복구하는 중 오류 발생:',
  );
  return {
    url: saved?.url || '',
    email: saved?.email || '',
    token: saved?.token || '',
    confluenceSpace: saved?.confluenceSpace || '',
    confluenceParentId: saved?.confluenceParentId || '',
    apiMode: saved?.apiMode || false,
  };
}

function readCalendarSettings() {
  const calendar = readStoredJson<{ calendarId?: string }>(
    'workflow_calendar_settings',
    '캘린더 설정을 복구하는 중 오류 발생:',
  );
  const oauth = readStoredJson<{
    clientId?: string;
    clientSecret?: string;
    accessToken?: string;
    refreshToken?: string;
  }>('workflow_calendar_oauth', 'OAuth 캘린더 설정 복구 중 오류:');
  return {
    calendarId: calendar?.calendarId || '',
    calendarClientId: oauth?.clientId || '',
    calendarClientSecret: oauth?.clientSecret || '',
    calendarAccessToken: oauth?.accessToken || '',
    calendarRefreshToken: oauth?.refreshToken || '',
  };
}

function readRegisteredMembers(): string[] {
  const key = 'workflow_registered_members';
  if (!localStorage.getItem(key)) {
    localStorage.setItem(key, JSON.stringify([]));
    return [];
  }
  return readStoredJson<string[]>(key, '팀원 목록 복구 중 오류 발생:') ?? [];
}

function readLocalSettings(): LocalSettings {
  return {
    ...readJiraSettings(),
    ...readCalendarSettings(),
    projectKey: localStorage.getItem('workflow_project_key') ?? DEFAULT_PROJECT_KEY,
    teamMembers: localStorage.getItem('workflow_filter_members') ?? '',
    registeredMembers: readRegisteredMembers(),
  };
}

function cleanOAuthUrlParams(): void {
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete('calendar_auth');
  cleanUrl.searchParams.delete('calendar_code');
  cleanUrl.searchParams.delete('calendar_error');
  cleanUrl.searchParams.delete('calendar_id');
  window.history.replaceState({}, '', cleanUrl);
}

async function handleOAuthCallback(
  code: string,
  clientId: string,
  clientSecret: string,
): Promise<void> {
  const {
    setCalendarAccessToken,
    setCalendarRefreshToken,
    setCalendarAuthStatus,
  } = getTypedSettingsStore();

  try {
    setCalendarAuthStatus('connecting');
    const tokenData = await exchangeCalendarOAuthCode({ code, clientId, clientSecret });
    setCalendarAccessToken(tokenData.access_token);
    if (tokenData.refresh_token) {
      setCalendarRefreshToken(tokenData.refresh_token);
    }
    setCalendarAuthStatus('connected');

    const oauthData = {
      clientId,
      clientSecret,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || '',
      expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
      authMode: 'oauth',
    };
    localStorage.setItem('workflow_calendar_oauth', JSON.stringify(oauthData));
    console.log('[Calendar OAuth] 토큰 교환 성공');
  } catch (err: unknown) {
    console.error('[Calendar OAuth] 토큰 교환 실패:', err);
    setCalendarAuthStatus('error');
    const message = err instanceof Error ? err.message : String(err);
    alert(`Google Calendar 인증 실패: ${message}`);
  }
}

async function completeCalendarAuth(
  code: string,
  calendarId: string | null,
  { calendarClientId, calendarClientSecret }: ResolvedSettings,
): Promise<void> {
  if (calendarId) {
    getTypedSettingsStore().setCalendarId(calendarId);
    localStorage.setItem('workflow_calendar_settings', JSON.stringify({ calendarId }));
  }
  if (!calendarClientId || !calendarClientSecret) {
    alert('OAuth Client ID / Secret이 저장되어 있지 않습니다. 먼저 설정을 저장해 주세요.');
    return;
  }
  await handleOAuthCallback(code, calendarClientId, calendarClientSecret);
}

/** Google 인증 후 돌아온 URL이면 결과를 처리한다. 그 외에는 아무 일도 하지 않는다. */
async function handleCalendarAuthRedirect(resolved: ResolvedSettings): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('calendar_code');

  switch (params.get('calendar_auth')) {
    case 'success':
      if (!code) return;
      cleanOAuthUrlParams();
      await completeCalendarAuth(code, params.get('calendar_id'), resolved);
      return;
    case 'denied':
      cleanOAuthUrlParams();
      alert('Google Calendar 인증이 거부되었습니다.');
      return;
    case 'error':
      cleanOAuthUrlParams();
      alert(`Google Calendar 인증 오류: ${params.get('calendar_error') || '알 수 없는 오류'}`);
      return;
  }
}

function getInitialConnectionStatus({ fromEnv, apiMode }: ResolvedSettings): ConnectionStatus {
  if (fromEnv) return { dot: 'success', text: '환경 변수 설정 적용됨 — Jira API 대기 중' };
  if (apiMode) return { dot: 'success', text: 'Jira API 대기 중' };
  return { dot: 'accent', text: '시뮬레이션 모드 작동 중' };
}

/** 서버 설정을 못 불러와도 로컬 설정만으로 시작할 수 있다. */
async function fetchAppConfigOrNull(): Promise<AppConfig | null> {
  try {
    return await fetchAppConfig();
  } catch (err: unknown) {
    console.warn('[AppConfig] 서버 env 설정을 불러오지 못했습니다:', err);
    return null;
  }
}

export function useAppBootstrap(): { mounted: boolean; isConfigLoaded: boolean } {
  const mounted = useTypedUiStore((s) => s.mounted);
  const isConfigLoaded = useTypedUiStore((s) => s.isConfigLoaded);
  const queryClient = useQueryClient();

  useEffect(() => {
    getTypedUiStore().setMounted(true);
    getTypedFilterStore().initDefaultDates();

    let cancelled = false;

    async function bootstrap(): Promise<void> {
      const localSettings = readLocalSettings();
      const envConfig = await fetchAppConfigOrNull();
      if (cancelled) return;

      const resolved = resolveAppSettings(localSettings, envConfig);
      getTypedSettingsStore().applyResolvedSettings(resolved);
      getTypedFilterStore().syncFromResolvedSettings({
        projectKey: resolved.projectKey,
        teamMembers: resolved.teamMembers,
      });

      const { setConnectionStatus, setConfigLoaded } = getTypedUiStore();
      if (resolved.fromEnv) console.log('[AppConfig] 서버 환경 변수로 설정이 적용되었습니다.');
      setConnectionStatus(getInitialConnectionStatus(resolved));

      await handleCalendarAuthRedirect(resolved);

      setConfigLoaded(true);
      queryClient.invalidateQueries({ queryKey: ['jira', 'dashboard'] });
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  return { mounted, isConfigLoaded };
}
