import { NextRequest, NextResponse } from 'next/server';
import { parseVacationEvent } from '../../../utils/jira';
import { getRegisteredMembers } from '../../../utils/server/jqlMemberScope';

/**
 * Google Calendar 이벤트 조회 & 토큰 교환/갱신 API
 * 
 * POST /api/calendar/events
 * 
 * 동작 모드 (body.action):
 * 1. "exchange" — authorization code를 access_token + refresh_token으로 교환
 * 2. "refresh"  — refresh_token으로 access_token 갱신
 * 3. "events"   — access_token으로 Calendar 이벤트 조회
 */

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}

interface GoogleCalendarEventsResponse {
  items?: unknown[];
}

interface GoogleApiErrorBody {
  error?: {
    message?: string;
  };
}

interface HttpError extends Error {
  status?: number;
}

/** 사용자가 구글 인증을 다시 해야 풀리는 오류 */
class ReauthRequiredError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

interface CalendarEventsRequestBody {
  action: string;
  code?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  accessToken?: string;
  calendarId?: string;
  timeMin?: string;
  timeMax?: string;
}

interface RefreshCredentials {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}

interface EventsQuery {
  calendarId: string;
  timeMin: string;
  timeMax: string;
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function errorResponse(err: unknown, fallbackStatus: number): NextResponse {
  return NextResponse.json(
    { error: toErrorMessage(err) },
    { status: (err as HttpError).status || fallbackStatus }
  );
}

function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

/** 요청에 값이 없으면 서버 환경 변수로 채운다. */
function resolveCredentials(body: CalendarEventsRequestBody) {
  return {
    calendarId: body.calendarId || process.env.CALENDAR_ID?.trim(),
    accessToken: body.accessToken || process.env.GOOGLE_ACCESS_TOKEN?.trim(),
    refreshToken: body.refreshToken || process.env.GOOGLE_REFRESH_TOKEN?.trim(),
    clientId: body.clientId || process.env.GOOGLE_CLIENT_ID?.trim(),
    clientSecret: body.clientSecret || process.env.GOOGLE_CLIENT_SECRET?.trim(),
  };
}

type Credentials = ReturnType<typeof resolveCredentials>;

function getRefreshCredentials({ refreshToken, clientId, clientSecret }: Credentials): RefreshCredentials | null {
  if (!refreshToken || !clientId || !clientSecret) return null;
  return { refreshToken, clientId, clientSecret };
}

async function requestToken(params: Record<string, string>, failureLabel: string): Promise<GoogleTokenResponse> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });

  if (!response.ok) {
    throw new Error(`${failureLabel} (${response.status}): ${await response.text()}`);
  }

  return response.json() as Promise<GoogleTokenResponse>;
}

/**
 * Refresh token → 새 access_token 발급
 */
function refreshAccessToken({ refreshToken, clientId, clientSecret }: RefreshCredentials): Promise<GoogleTokenResponse> {
  return requestToken(
    {
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
    },
    '토큰 갱신 실패'
  );
}

function extractGoogleErrorMessage(responseText: string): string {
  try {
    const parsed = JSON.parse(responseText) as GoogleApiErrorBody;
    return parsed.error?.message || responseText;
  } catch {
    return responseText; // JSON이 아닌 응답
  }
}

function describeCalendarError(responseText: string): string {
  const message = extractGoogleErrorMessage(responseText);
  const isApiDisabled = message.includes('has not been used in project') || message.includes('disabled');
  if (!isApiDisabled) return message;
  return `Google Calendar API가 활성화되지 않았습니다. Google Cloud Console(https://console.cloud.google.com)에서 Calendar API를 활성화해주세요. 상세 에러: ${message}`;
}

/**
 * Google Calendar Events API 호출
 */
async function fetchCalendarEvents(
  accessToken: string,
  { calendarId, timeMin, timeMax }: EventsQuery
): Promise<GoogleCalendarEventsResponse> {
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const url = `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = new Error(describeCalendarError(await response.text())) as HttpError;
    error.status = response.status;
    throw error;
  }

  return response.json() as Promise<GoogleCalendarEventsResponse>;
}

interface CalendarEventItem {
  summary?: string;
}

function scopeVacationEvents(items: unknown[] | undefined): unknown[] {
  const events = items || [];
  const roster = getRegisteredMembers();
  if (roster.length === 0) return events;

  return events.filter((item) => {
    const summary = (item as CalendarEventItem).summary || '';
    const { isVacation, name } = parseVacationEvent(summary);
    if (!isVacation || !name) return true;
    return roster.includes(name);
  });
}

async function getUsableAccessToken(credentials: Credentials): Promise<string> {
  if (credentials.accessToken) return credentials.accessToken;

  const refreshCredentials = getRefreshCredentials(credentials);
  const refreshed = refreshCredentials && await refreshAccessToken(refreshCredentials).catch((err: unknown) => {
    throw new ReauthRequiredError(`토큰 갱신 실패: ${toErrorMessage(err)}`, (err as HttpError).status || 401);
  });
  if (!refreshed?.access_token) {
    throw new ReauthRequiredError('accessToken 또는 refreshToken이 필요합니다.', 401);
  }
  return refreshed.access_token;
}

function isUnauthorized(err: unknown): boolean {
  return (err as HttpError).status === 401 || toErrorMessage(err).includes('401');
}

async function refreshAndFetchEvents(refreshCredentials: RefreshCredentials, query: EventsQuery) {
  try {
    const { access_token: accessToken } = await refreshAccessToken(refreshCredentials);
    const data = await fetchCalendarEvents(accessToken, query);
    return { items: scopeVacationEvents(data.items), newAccessToken: accessToken };
  } catch (err) {
    throw new ReauthRequiredError(`갱신 후 재시도 실패: ${toErrorMessage(err)}`, (err as HttpError).status || 401);
  }
}

/** 1. Authorization code → token 교환 */
async function handleExchange(body: CalendarEventsRequestBody, origin: string): Promise<NextResponse> {
  const { code } = body;
  const { clientId, clientSecret } = resolveCredentials(body);
  if (!code || !clientId || !clientSecret) {
    return badRequest('code, clientId, clientSecret가 모두 필요합니다.');
  }

  try {
    const tokenData = await requestToken(
      {
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/calendar/callback`,
        grant_type: 'authorization_code',
      },
      '토큰 교환 실패'
    );
    console.log('[Calendar Events API] 토큰 교환 성공');
    return NextResponse.json({
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || null,
      expires_in: tokenData.expires_in,
      token_type: tokenData.token_type,
    });
  } catch (err) {
    return errorResponse(err, 400);
  }
}

/** 2. Refresh token → 새 access_token 발급 */
async function handleRefresh(body: CalendarEventsRequestBody): Promise<NextResponse> {
  const refreshCredentials = getRefreshCredentials(resolveCredentials(body));
  if (!refreshCredentials) {
    return badRequest('refreshToken, clientId, clientSecret가 모두 필요합니다.');
  }

  try {
    const tokenData = await refreshAccessToken(refreshCredentials);
    console.log('[Calendar Events API] 토큰 갱신 성공');
    return NextResponse.json({
      access_token: tokenData.access_token,
      expires_in: tokenData.expires_in,
      token_type: tokenData.token_type,
    });
  } catch (err) {
    return errorResponse(err, 400);
  }
}

/** 3. 캘린더 이벤트 조회. 토큰이 없거나 만료됐으면 갱신해서 조회한다. */
async function handleEvents(body: CalendarEventsRequestBody): Promise<NextResponse> {
  const { timeMin, timeMax } = body;
  if (!timeMin || !timeMax) return badRequest('timeMin, timeMax가 필요합니다.');

  // 배포 환경은 클라이언트에 캘린더 값을 내려주지 않는다.
  // env에 calendarId/토큰이 없으면 조회를 건너뛰고 빈 목록을 반환한다.
  const credentials = resolveCredentials(body);
  const { calendarId } = credentials;
  if (!calendarId || (!credentials.accessToken && !credentials.refreshToken)) {
    return NextResponse.json({ items: [] });
  }

  const query = { calendarId, timeMin, timeMax };
  const accessToken = await getUsableAccessToken(credentials);
  try {
    const data = await fetchCalendarEvents(accessToken, query);
    return NextResponse.json({
      items: scopeVacationEvents(data.items),
      newAccessToken: accessToken !== credentials.accessToken ? accessToken : null,
    });
  } catch (err) {
    const refreshCredentials = getRefreshCredentials(credentials);
    if (!refreshCredentials || !isUnauthorized(err)) throw err;
    return NextResponse.json(await refreshAndFetchEvents(refreshCredentials, query));
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CalendarEventsRequestBody;

    switch (body.action) {
      case 'exchange':
        return await handleExchange(body, new URL(request.url).origin);
      case 'refresh':
        return await handleRefresh(body);
      case 'events':
        return await handleEvents(body);
      default:
        return badRequest(`알 수 없는 action: ${body.action}. "exchange", "refresh", "events" 중 하나를 사용하세요.`);
    }
  } catch (error) {
    if (error instanceof ReauthRequiredError) {
      return NextResponse.json({ error: error.message, needReauth: true }, { status: error.status });
    }
    console.error('[Calendar Events API] Error:', error);
    return errorResponse(error, 500);
  }
}
