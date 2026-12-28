import { NextRequest, NextResponse } from 'next/server';
import { createWeeklyExcelWorkbook } from '../../utils/server/createWeeklyExcel';
import type { WeeklyExcelPayload } from '../../types';

function isWeeklyExcelPayload(value: unknown): value is WeeklyExcelPayload {
  const payload = value as Partial<WeeklyExcelPayload> | null;
  return (
    typeof payload?.dateStart === 'string' &&
    typeof payload.dateEnd === 'string' &&
    typeof payload.previousWeekText === 'string' &&
    typeof payload.nextWeekPlanText === 'string'
  );
}

export async function POST(request: NextRequest) {
  try {
    const payload: unknown = await request.json();
    if (!isWeeklyExcelPayload(payload)) {
      return NextResponse.json({ error: '주간 업무 데이터가 필요합니다.' }, { status: 400 });
    }

    const workbook = await createWeeklyExcelWorkbook(payload);
    return new NextResponse(new Uint8Array(workbook), {
      headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[weekly-excel]', error);
    return NextResponse.json({ error: `엑셀 생성 실패: ${message}` }, { status: 500 });
  }
}
