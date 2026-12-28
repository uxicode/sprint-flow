import type { AppConfig, LocalSettings, ResolvedSettings } from '../types';

const DEFAULT_PROJECT_KEY = 'DI26';

type Env = AppConfig | null | undefined;

/** env에 비어 있는 항목은 브라우저 저장값으로 채운다. */
function resolveJiraSettings(local: LocalSettings, env: Env) {
  const jiraEnv = env?.hasJiraCredentials ? env : null;
  return {
    url: jiraEnv?.jiraUrl || local.url || '',
    email: jiraEnv?.jiraEmail || local.email || '',
    token: jiraEnv?.jiraToken || local.token || '',
    confluenceSpace: jiraEnv?.confluenceSpace || local.confluenceSpace || '',
    confluenceParentId: jiraEnv?.confluenceParentId || local.confluenceParentId || '',
  };
}

/**
 * 배포 환경은 캘린더 값을 마스킹하므로, env가 있다고 판단되면 브라우저 저장값으로 덮지 않는다.
 * 실제 CALENDAR_ID/토큰은 /api/calendar/events가 서버 env로 채운다.
 */
function resolveCalendarSettings(local: LocalSettings, env: Env) {
  if (env?.hasCalendarCredentials) {
    return {
      calendarId: env.calendarId || '',
      calendarClientId: env.googleClientId || '',
      calendarClientSecret: env.googleClientSecret || '',
      calendarAccessToken: env.googleAccessToken || '',
      calendarRefreshToken: env.googleRefreshToken || '',
    };
  }
  return {
    calendarId: local.calendarId || '',
    calendarClientId: local.calendarClientId || '',
    calendarClientSecret: local.calendarClientSecret || '',
    calendarAccessToken: local.calendarAccessToken || '',
    calendarRefreshToken: local.calendarRefreshToken || '',
  };
}

function resolveProjectScope(local: LocalSettings, env: Env) {
  return {
    projectKey: env?.projectKey || local.projectKey || DEFAULT_PROJECT_KEY,
    teamMembers: env?.teamMembers || local.teamMembers || '',
    registeredMembers: env?.registeredMembers?.length ? env.registeredMembers : local.registeredMembers || [],
  };
}

/**
 * 서버 env 설정을 localStorage 설정보다 우선 적용합니다.
 * Jira 자격 증명이 env에 있으면 API 모드를 자동 활성화합니다.
 */
export function resolveAppSettings(local: LocalSettings, env: Env): ResolvedSettings {
  const hasEnvJira = !!env?.hasJiraCredentials;
  const hasEnvCalendar = !!env?.hasCalendarCredentials;
  const jira = resolveJiraSettings(local, env);
  const calendar = resolveCalendarSettings(local, env);

  const hasLocalJira = !!(jira.url && jira.email && jira.token);
  const hasCalendarToken = !!(calendar.calendarAccessToken || calendar.calendarRefreshToken);
  const hasLocalCalendar =
    !!(calendar.calendarId && calendar.calendarClientId && calendar.calendarClientSecret) && hasCalendarToken;
  const hasJiraCredentials = hasEnvJira || hasLocalJira;

  return {
    ...jira,
    ...calendar,
    ...resolveProjectScope(local, env),
    apiMode: hasJiraCredentials && (hasEnvJira || local.apiMode),
    hasJiraCredentials,
    hasCalendarCredentials: hasEnvCalendar || hasLocalCalendar,
    fromEnv: hasEnvJira || hasEnvCalendar,
  };
}
