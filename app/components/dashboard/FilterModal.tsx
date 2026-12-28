'use client';

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface FilterModalProps {
  id: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** 팝업 위에 열린 달력이 있으면 Esc/바깥 클릭은 달력만 닫는다. */
const isDatePickerOpen = () => !!document.querySelector('.date-range-popover--portal');

/** 열려 있을 때만 마운트한다. */
export default function FilterModal({ id, title, onClose, children }: FilterModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDatePickerOpen()) onClose();
    };
    // 달력의 Esc 핸들러가 먼저 달력을 닫기 전에 상태를 확인하도록 캡처 단계에서 처리
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const handleBackdropMouseDown = (e: MouseEvent) => {
    if (e.target === e.currentTarget && !isDatePickerOpen()) onClose();
  };

  return createPortal(
    <div className="filter-modal-overlay" onMouseDown={handleBackdropMouseDown}>
      <div
        ref={dialogRef}
        id={id}
        className="filter-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
      >
        <div className="filter-modal__header">
          <h3 id={`${id}-title`}>{title}</h3>
          <button type="button" className="filter-modal__close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
