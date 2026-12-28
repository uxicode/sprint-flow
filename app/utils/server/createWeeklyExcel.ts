import ExcelJS from 'exceljs';
import dayjs from 'dayjs';
import { formatWeekHeader } from '../weeklyExcelData';
import type { WeeklyExcelPayload } from '../../types';

const COLUMN_WIDTH = 70;
const HEADER_HEIGHT_PT = 24;
const LINE_HEIGHT_PT = 16;
const MAX_ROW_HEIGHT_PT = 409; // 엑셀이 허용하는 최대 행 높이
const LAST_LATIN1_CODE = 0xff;
const DAYS_PER_WEEK = 7;

/** 한글은 약 2칸을 차지한다고 보고 줄바꿈 후의 줄 수를 추정한다. */
function estimateLineCount(text: string): number {
  return text.split('\n').reduce((total, line) => {
    const width = Array.from(line).reduce((sum, ch) => sum + (ch.charCodeAt(0) > LAST_LATIN1_CODE ? 2 : 1), 0);
    return total + Math.max(1, Math.ceil(width / COLUMN_WIDTH));
  }, 0);
}

function addDays(date: string, days: number): string {
  return dayjs(date).add(days, 'day').format('YYYY-MM-DD');
}

/** 다른 문서에 셀 단위로 복사해 붙여넣을 수 있도록 전주/금주 내용을 한 셀씩 담은 시트를 만든다. */
export async function createWeeklyExcelWorkbook(payload: WeeklyExcelPayload): Promise<Buffer> {
  const { dateStart, dateEnd, previousWeekText, nextWeekPlanText } = payload;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('주간업무', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = [{ width: COLUMN_WIDTH }, { width: COLUMN_WIDTH }];

  const header = sheet.addRow([
    formatWeekHeader('전주', dateStart, dateEnd, '진척사항'),
    formatWeekHeader('금주', addDays(dateStart, DAYS_PER_WEEK), addDays(dateEnd, DAYS_PER_WEEK), '예정사항'),
  ]);
  const content = sheet.addRow([previousWeekText, nextWeekPlanText]);

  header.height = HEADER_HEIGHT_PT;
  content.height = Math.min(
    MAX_ROW_HEIGHT_PT,
    Math.max(estimateLineCount(previousWeekText), estimateLineCount(nextWeekPlanText)) * LINE_HEIGHT_PT,
  );

  const thin = { style: 'thin' as const };
  [header, content].forEach((row) => {
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = { top: thin, left: thin, bottom: thin, right: thin };
    });
  });
  header.eachCell((cell) => {
    cell.font = { bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
  });
  content.eachCell({ includeEmpty: true }, (cell) => {
    cell.alignment = { wrapText: true, vertical: 'top' };
  });

  return Buffer.from(new Uint8Array(await workbook.xlsx.writeBuffer()));
}
