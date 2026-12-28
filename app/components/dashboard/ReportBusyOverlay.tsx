interface ReportBusyOverlayProps {
  /** true면 엑셀 생성, false면 보고서 다운로드 안내를 보여준다 */
  isCreatingExcel: boolean;
}

export default function ReportBusyOverlay({ isCreatingExcel }: ReportBusyOverlayProps) {
  return (
    <div
      className="report-download-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-live="polite"
      aria-label={isCreatingExcel ? '주간 업무 엑셀 생성 중' : '주간 업무 보고서 다운로드 중'}
    >
      <div className="report-download-overlay__panel card">
        <div className="analytics-spinner" />
        <p className="report-download-overlay__message">
          {isCreatingExcel ? '주간 업무 엑셀을 만드는 중입니다...' : '주간 업무 보고서를 생성하는 중입니다...'}
        </p>
        <p className="report-download-overlay__hint">
          {isCreatingExcel
            ? '전주 진척사항과 금주 예정사항을 시트에 정리하고 있습니다.'
            : '일정 데이터를 불러와 에픽 진행률을 계산하고 있습니다. 잠시만 기다려 주세요.'}
        </p>
        <div className="report-download-progress" aria-hidden="true">
          <div className="report-download-progress__bar" />
        </div>
      </div>
    </div>
  );
}
