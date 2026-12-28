import type { ChangeEvent, CSSProperties, MouseEvent, PointerEvent, RefObject } from 'react';
import type { TodoItem } from '../../types';
import {
  DEFAULT_END_HOUR,
  DEFAULT_START_HOUR,
  type DragType,
  formatHourLabel,
  formatTimeRange,
  HOUR_HEIGHT,
  HOURS_PER_DAY,
  SLOT_HOURS,
} from './todo-time';
import { getDisplayTitle, getEventColor, type TodoDraft } from './todo-item';

const HOURS = Array.from({ length: HOURS_PER_DAY }, (_, i) => i);

export interface TodoEventActions {
  onDragStart: (e: PointerEvent, item: TodoItem, type: DragType) => void;
  onViewDetail: (item: TodoItem, e: MouseEvent) => void;
  onEdit: (item: TodoItem, e: MouseEvent) => void;
  onDelete: (id: string, e: MouseEvent) => void;
  onToggleCompleted: (id: string, e: ChangeEvent) => void;
}

function getBlockStyle(item: TodoDraft, startHour: number, endHour: number): CSSProperties {
  return {
    top: `${startHour * HOUR_HEIGHT}px`,
    height: `${Math.max(SLOT_HOURS, endHour - startHour) * HOUR_HEIGHT}px`,
    backgroundColor: getEventColor(item, '일정'),
  };
}

/** 작성 중인 신규 일정 실시간 프리뷰 (구글 캘린더 동일 UX) */
function DraftBlock({ draft }: { draft: TodoDraft }) {
  const startHour = draft.startHour ?? DEFAULT_START_HOUR;
  const endHour = draft.endHour ?? DEFAULT_END_HOUR;

  return (
    <div className="todo-event-block todo-event-block--preview" style={getBlockStyle(draft, startHour, endHour)}>
      <div className="todo-event-content">
        <div className="todo-event-title">{getDisplayTitle(draft)}</div>
        <div className="todo-event-time">{formatTimeRange(startHour, endHour)}</div>
      </div>
    </div>
  );
}

interface EventBlockProps {
  item: TodoItem;
  isDragging: boolean;
  actions: TodoEventActions;
}

function EventBlock({ item, isDragging, actions }: EventBlockProps) {
  const startHour = item.startHour ?? 0;
  const endHour = item.endHour ?? 1;
  const displayTitle = getDisplayTitle(item);

  return (
    <div
      className={`todo-event-block ${isDragging ? 'is-dragging' : ''} ${item.completed ? 'is-completed' : ''}`}
      style={getBlockStyle(item, startHour, endHour)}
      onPointerDown={(e) => actions.onDragStart(e, item, 'move')}
      onClick={(e) => actions.onViewDetail(item, e)}
      title={`${displayTitle} (${formatTimeRange(startHour, endHour)})\n클릭 시 일정 상세 정보 보기, 드래그 시 시간대 이동`}
    >
      {/* 상단 리사이즈 핸들 */}
      <div
        className="todo-resize-handle todo-resize-handle--top"
        onPointerDown={(e) => actions.onDragStart(e, item, 'resize-top')}
        title="상단 핸들: 시작 시간 변경"
      />

      <div className="todo-event-content">
        <div className="todo-event-header-row">
          <div className="todo-event-title-row">
            <label className="todo-event-checkbox-wrapper" onClick={(e) => e.stopPropagation()}>
              <input
                type="checkbox"
                className="todo-event-checkbox"
                checked={!!item.completed}
                onChange={(e) => actions.onToggleCompleted(item.id, e)}
                title={item.completed ? '완료됨 — 클릭하여 해제' : '미완료 — 클릭하여 완료 처리'}
              />
              <span className="todo-event-checkmark" />
            </label>
            <div className="todo-event-title">{displayTitle}</div>
          </div>

          <div className="todo-event-time">
            {formatTimeRange(startHour, endHour)}
          </div>
        </div>

        <div className="todo-event-actions">
          <button
            type="button"
            className="todo-action-btn edit-btn"
            onClick={(e) => actions.onEdit(item, e)}
            title="일정 수정"
            aria-label="일정 수정"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
            </svg>
          </button>
          <button
            type="button"
            className="todo-action-btn delete-btn"
            onClick={(e) => actions.onDelete(item.id, e)}
            title="일정 삭제"
            aria-label="일정 삭제"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        </div>
      </div>

      {/* 하단 리사이즈 핸들 */}
      <div
        className="todo-resize-handle todo-resize-handle--bottom"
        onPointerDown={(e) => actions.onDragStart(e, item, 'resize-bottom')}
        title="하단 핸들: 종료 시간 변경"
      />
    </div>
  );
}

interface TodoTimelineProps {
  containerRef: RefObject<HTMLDivElement | null>;
  items: TodoItem[];
  draft: TodoDraft | null;
  draggingId: string | null;
  onSlotClick: (hour: number) => void;
  actions: TodoEventActions;
}

/** 일간 뷰의 24시간 타임라인 */
export default function TodoTimeline({
  containerRef,
  items,
  draft,
  draggingId,
  onSlotClick,
  actions,
}: TodoTimelineProps) {
  return (
    <div className="todo-timeline-container" ref={containerRef}>
      <div className="todo-timeline-scroll">
        {/* 타임라인 레이어 (그리드 배경 및 시간 눈금) */}
        <div className="todo-time-slots">
          {HOURS.map((h) => (
            <div
              key={h}
              className="todo-hour-slot"
              onClick={() => onSlotClick(h)}
              title={`${formatHourLabel(h)} 일정 추가`}
            >
              <div className="todo-hour-label">{formatHourLabel(h)}</div>
              <div className="todo-hour-line" />
            </div>
          ))}
        </div>

        {/* 일정 사각 박스 오버레이 레이어 */}
        <div className="todo-events-overlay">
          {draft && <DraftBlock draft={draft} />}
          {items.map((item) => (
            <EventBlock key={item.id} item={item} isDragging={draggingId === item.id} actions={actions} />
          ))}
        </div>
      </div>
    </div>
  );
}
