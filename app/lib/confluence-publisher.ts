import { parseMarkdownToHtml } from '../utils/markdown';

const DEFAULT_ATLASSIAN_URL = 'https://ikoobdoc.atlassian.net';

interface ConfluencePublishRequestBody {
  type: string;
  title: string;
  space: { key: string };
  body: {
    storage: {
      value: string;
      representation: string;
    };
  };
  ancestors?: { id: string }[];
}

interface PublishReportParams {
  url: string;
  email: string;
  token: string;
  spaceKey: string;
  parentId?: string;
  title: string;
  markdown: string;
}

const stripTrailingSlash = (value: string): string => value.replace(/\/$/, '');

function normalizeHost(url: string): string {
  const trimmed = url.trim();
  try {
    if (trimmed.toLowerCase().startsWith('http')) {
      const { protocol, host } = new URL(trimmed);
      return `${protocol}//${host}`;
    }
  } catch (err: unknown) {
    console.warn('Confluence Host 파싱 에러:', err);
  }
  return stripTrailingSlash(trimmed);
}

function buildRequestBody({ title, spaceKey, parentId, markdown }: PublishReportParams): ConfluencePublishRequestBody {
  const markdownWithoutEpicMeta = markdown.replace(/ \*\(에픽:.*?\)\*/g, '');
  const body: ConfluencePublishRequestBody = {
    type: 'page',
    title,
    space: { key: spaceKey },
    body: {
      storage: {
        value: parseMarkdownToHtml(markdownWithoutEpicMeta),
        representation: 'storage',
      },
    },
  };
  if (parentId?.trim()) {
    body.ancestors = [{ id: parentId.trim() }];
  }
  return body;
}

/** 보고서를 새 페이지로 등록하고 문서 주소를 돌려준다. */
export async function publishReportToConfluence(params: PublishReportParams): Promise<string> {
  const host = normalizeHost(params.url);
  const targetUrl = `${host}/wiki/rest/api/content`;

  const response = await fetch(`/api/proxy?url=${encodeURIComponent(targetUrl)}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${params.email}:${params.token}`)}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildRequestBody(params)),
  });

  if (!response.ok) {
    console.error('Confluence API Error Response:', await response.text());
    throw new Error(`컨플루언스 서버 응답 에러 (코드: ${response.status})`);
  }

  const data = await response.json() as { _links?: { webui?: string } };
  return `${host}/wiki${data._links?.webui || ''}`;
}

/** 시뮬레이션 모드에서 보여줄 가짜 문서 주소 */
export function buildSimulatedPageLink(url: string, spaceKey: string): string {
  const host = stripTrailingSlash(url.trim() || DEFAULT_ATLASSIAN_URL);
  const pageId = Math.floor(Math.random() * 90000000) + 10000000;
  return `${host}/wiki/spaces/${spaceKey}/pages/${pageId}`;
}
