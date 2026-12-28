import { createPortal } from 'react-dom';
import dayjs from 'dayjs';
import {
  DEFAULT_END_HOUR,
  DEFAULT_START_HOUR,
  formatSelectOptionLabel,
  formatTimeRange,
  HOURS_PER_DAY,
  SLOT_HOURS,
} from './todo-time';
import { CATEGORY_COLORS, DEFAULT_COLOR, type TodoDraft } from './todo-item';

export type TodoModalMode = 'create' | 'detail' | 'edit';

const MODAL_TITLES: Record<TodoModalMode, string> = {
  detail: '📌 일정 상세 정보',
  edit: '✏️ 일정 수정',
  create: '✨ 새 일정 추가',
};

const START_HOUR_OPTIONS = Array.from({ length: HOURS_PER_DAY / SLOT_HOURS }, (_, i) => i * SLOT_HOURS);
const END_HOUR_OPTIONS = START_HOUR_OPTIONS.map((h) => h + SLOT_HOURS);
const MIN_DURATION_ON_START_CHANGE = 0.5; // 시작 시간을 바꿀 때 유지할 최소 길이 30분

interface TodoDetailProps {
  item: TodoDraft;
  selectedDate: string;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

function TodoDetail({ item, selectedDate, onEdit, onDelete, onClose }: TodoDetailProps) {
  return (
    <div className="todo-modal-body todo-detail-body">
      <div className="todo-detail-title-row">
        <div className="todo-detail-color-dot" style={{ backgroundColor: item.color || DEFAULT_COLOR }} />
        <h3 className="todo-detail-title">{item.title || '(제목 없음)'}</h3>
      </div>
      <div className="todo-detail-info-group">
        <div className="todo-detail-info-row">
          <span className="todo-detail-icon">🏷️</span>
          <span className="todo-detail-badge">{item.category || '할 일'}</span>
        </div>
        <div className="todo-detail-info-row">
          <span className="todo-detail-icon">🕒</span>
          <span>
            {dayjs(item.date || selectedDate).format('YYYY년 M월 D일 (ddd)')}{' '}
            {formatTimeRange(item.startHour ?? DEFAULT_START_HOUR, item.endHour ?? DEFAULT_END_HOUR)}
          </span>
        </div>
        {item.location && (
          <div className="todo-detail-info-row">
            <span className="todo-detail-icon">📍</span>
            <span>{item.location}</span>
          </div>
        )}
        {item.notes && (
          <div className="todo-detail-info-row">
            <span className="todo-detail-icon">📝</span>
            <span>{item.notes}</span>
          </div>
        )}
      </div>
      <div className="todo-modal-footer">
        <button
          type="button"
          className="btn btn-secondary btn-sm danger-btn"
          onClick={onDelete}
        >
          삭제
        </button>
        <div className="todo-footer-right">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onEdit}
          >
            ✏️ 수정
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

interface TodoFormProps {
  item: TodoDraft;
  selectedDate: string;
  onChange: (item: TodoDraft) => void;
  onSave: () => void;
  onDelete: () => void;
  onClose: () => void;
}

function TodoForm({ item, selectedDate, onChange, onSave, onDelete, onClose }: TodoFormProps) {
  const startHour = item.startHour ?? DEFAULT_START_HOUR;
  const endHour = item.endHour ?? DEFAULT_END_HOUR;

  const update = (changes: TodoDraft) => onChange({ ...item, ...changes });

  const changeStartHour = (newStart: number) => {
    const duration = Math.max(MIN_DURATION_ON_START_CHANGE, endHour - startHour);
    update({ startHour: newStart, endHour: Math.min(newStart + duration, HOURS_PER_DAY) });
  };

  return (
    <>
      <div className="todo-modal-body">
        {/* 제목 입력 */}
        <input
          type="text"
          className="todo-input-title"
          placeholder="제목 추가"
          value={item.title || ''}
          onChange={(e) => update({ title: e.target.value })}
          autoFocus
        />

        {/* 카테고리 탭 선택 */}
        <div className="todo-category-tabs">
          {(['할 일', '일정'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`todo-cat-btn ${item.category === cat ? 'active' : ''}`}
              onClick={() =>
                update({
                  category: cat,
                  color: CATEGORY_COLORS[cat] || DEFAULT_COLOR,
                })
              }
            >
              {cat}
            </button>
          ))}
        </div>

        {/* 시간 및 날짜 설정 */}
        <div className="todo-form-row">
          <span className="todo-form-icon">🕒</span>
          <div className="todo-form-field">
            <div className="todo-time-inputs">
              <input
                type="date"
                className="todo-date-picker"
                value={item.date || selectedDate}
                onChange={(e) => update({ date: e.target.value })}
              />
              <select
                className="todo-time-select"
                value={startHour}
                onChange={(e) => changeStartHour(parseFloat(e.target.value))}
              >
                {START_HOUR_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {formatSelectOptionLabel(h)}
                  </option>
                ))}
              </select>
              <span>~</span>
              <select
                className="todo-time-select"
                value={endHour}
                onChange={(e) =>
                  update({
                    endHour: parseFloat(e.target.value),
                  })
                }
              >
                {END_HOUR_OPTIONS.map((h) => (
                  <option key={h} value={h} disabled={h <= (item.startHour ?? 0)}>
                    {formatSelectOptionLabel(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 장소 / 참석자 */}
        <div className="todo-form-row">
          <span className="todo-form-icon">📍</span>
          <input
            type="text"
            className="todo-form-input"
            placeholder="회의실 또는 위치 추가"
            value={item.location || ''}
            onChange={(e) => update({ location: e.target.value })}
          />
        </div>

        {/* 설명 / 메모 */}
        <div className="todo-form-row">
          <span className="todo-form-icon">📝</span>
          <textarea
            className="todo-form-textarea"
            placeholder="설명 또는 메모 추가"
            rows={2}
            value={item.notes || ''}
            onChange={(e) => update({ notes: e.target.value })}
          />
        </div>

        {/* 라벨 색상 선택 */}
        <div className="todo-form-row">
          <span className="todo-form-icon">🎨</span>
          <div className="todo-color-picker">
            {Object.entries(CATEGORY_COLORS).map(([name, colorHex]) => (
              <button
                key={name}
                type="button"
                className={`todo-color-swatch ${item.color === colorHex ? 'selected' : ''}`}
                style={{ backgroundColor: colorHex }}
                onClick={() => update({ color: colorHex })}
                title={name}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="todo-modal-footer">
        {item.id && (
          <button
            type="button"
            className="btn btn-secondary btn-sm danger-btn"
            onClick={onDelete}
          >
            삭제
          </button>
        )}
        <div className="todo-footer-right">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
          >
            취소
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onSave}
          >
            저장
          </button>
        </div>
      </div>
    </>
  );
}

type TodoEventModalProps = TodoDetailProps & TodoFormProps & { mode: TodoModalMode };

/** 구글 캘린더 스타일 일정 생성/수정/상세보기 모달 */
export default function TodoEventModal({ mode, onEdit, ...props }: TodoEventModalProps) {
  return createPortal(
    <div className="todo-modal-overlay" onClick={props.onClose}>
      <div className="todo-modal-dialog card" onClick={(e) => e.stopPropagation()}>
        <div className="todo-modal-header">
          <span className="todo-modal-type-badge">{MODAL_TITLES[mode]}</span>
          <button type="button" className="todo-modal-close-btn" onClick={props.onClose}>
            ✕
          </button>
        </div>
        {mode === 'detail' ? <TodoDetail {...props} onEdit={onEdit} /> : <TodoForm {...props} />}
      </div>
    </div>,
    document.body,
  );
}
