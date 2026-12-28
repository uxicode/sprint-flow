import dayjs from 'dayjs';
import { getStatusCategory, isOtherEpicTicket } from './jira';
import type { Ticket, WeeklyExcelPayload } from '../types';

function statusLabel(ticket: Ticket): string {
  const category = getStatusCategory(ticket);
  if (category === 'Done') return '완료';
  if (category === 'In Progress') return '진행 중';
  return '대기 중';
}

function cleanTicketSummary(summary: string): string {
  return (summary || '')
    .replace(/^\s*\[[^\]]+\]\s*/, '')
    .replace(/\((?:BE|FE|MO)\)\s*/gi, '')
    .replace(/^\s*\[[^\]]+\]\s*/, '')
    .trim();
}

function formatDateRangeLabel(start: string, end: string): string {
  const startLabel = `${dayjs(start).month() + 1}/${dayjs(start).date()}`;
  const endLabel = `${dayjs(end).month() + 1}/${dayjs(end).date()}`;
  return `${startLabel}~${endLabel}`;
}

function isQaTicket(ticket: Ticket): boolean {
  return /\bQA\b/i.test(`${ticket.epic?.summary || ''} ${ticket.summary || ''}`);
}

function buildQaSummaryLine(tickets: Ticket[]): string {
  const counts = new Map<string, number>();
  tickets.forEach((ticket) => {
    const label = statusLabel(ticket);
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return `- QA ${Array.from(counts, ([label, count]) => `${count}건(${label})`).join(', ')}`;
}

/** 에픽 원래 제목을 그대로 머리글로 쓰고 그 아래에 티켓을 나열한다. QA 티켓은 에픽별 건수로 요약한다. */
function buildGroupedReportText(tickets: Ticket[]): string {
  const ticketsByEpic = new Map<string, Ticket[]>();
  tickets.forEach((ticket) => {
    const epicTitle = ticket.epic?.summary?.trim() || '기타 업무';
    ticketsByEpic.set(epicTitle, [...(ticketsByEpic.get(epicTitle) || []), ticket]);
  });

  return Array.from(ticketsByEpic, ([epicTitle, epicTickets]) => {
    const qaTickets = epicTickets.filter(isQaTicket);
    const lines = epicTickets
      .filter((ticket) => !isQaTicket(ticket))
      .map((ticket) => `- ${cleanTicketSummary(ticket.summary) || ticket.summary} (${statusLabel(ticket)})`);
    if (qaTickets.length > 0) lines.push(buildQaSummaryLine(qaTickets));
    return [epicTitle, ...lines].join('\n');
  }).join('\n');
}

export function buildWeeklyExcelPayload(
  tickets: Ticket[],
  nextTickets: Ticket[],
  dateStart: string,
  dateEnd: string,
): WeeklyExcelPayload {
  const standardTickets = tickets.filter(t => !isOtherEpicTicket(t));
  const standardNextTickets = nextTickets.filter(t => !isOtherEpicTicket(t));
  return {
    dateStart,
    dateEnd,
    previousWeekText: buildGroupedReportText(standardTickets),
    nextWeekPlanText: buildGroupedReportText(standardNextTickets),
  };
}

export function formatWeekHeader(prefix: string, start: string, end: string, suffix: string): string {
  return `${prefix}(${formatDateRangeLabel(start, end)}) ${suffix}`;
}
