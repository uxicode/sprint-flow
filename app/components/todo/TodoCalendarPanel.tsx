'use client';

import { useState, useEffect, useRef, useCallback, type ChangeEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import type { TodoItem } from '../../types';
import { useTodoItems } from '../../hooks/use-todo-items';
import MonthCalendarView from './MonthCalendarView';
import TodoEventModal, { type TodoModalMode } from './TodoEventModal';
import TodoTimeline from './TodoTimeline';
import TodoViewTabs, { type TodoViewMode } from './TodoViewTabs';
import WeeklySummaryView from './WeeklySummaryView';
import { buildItemFromDraft, createDraft, type TodoDraft } from './todo-item';
import { type DragType, getDraggedRange, HOUR_HEIGHT, type HourRange } from './todo-time';

dayjs.locale('ko');

const INITIAL_SCROLL_HOUR = 8;
const NEW_ITEM_START_HOUR = 10;
const DRAG_THRESHOLD_PX = 3; // 이보다 적게 움직이면 클릭으로 본다

interface DragState {
  id: string;
  type: DragType;
  startY: number;
  initialRange: HourRange;
}

export default function TodoCalendarPanel() {
  const [viewMode, setViewMode] = useState<TodoViewMode>('daily');
  const [currentMonth, setCurrentMonth] = useState(() => dayjs().startOf('month'));
  const [selectedDate, setSelectedDate] = useState(() => dayjs().format('YYYY-MM-DD'));
  const { items, setItems, saveItems } = useTodoItems();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<TodoModalMode>('create');
  const [editingItem, setEditingItem] = useState<TodoDraft | null>(null);

  const [drag, setDrag] = useState<DragState | null>(null);
  const wasDraggedRef = useRef(false);
  const gridBodyRef = useRef<HTMLDivElement>(null);

  // 처음 열 때 업무 시작 시간대가 보이도록 스크롤
  useEffect(() => {
    if (gridBodyRef.current) {
      gridBodyRef.current.scrollTop = INITIAL_SCROLL_HOUR * HOUR_HEIGHT;
    }
  }, []);

  // 날짜 조작
  const handlePrevDay = () => setSelectedDate((prev) => dayjs(prev).subtract(1, 'day').format('YYYY-MM-DD'));
  const handleNextDay = () => setSelectedDate((prev) => dayjs(prev).add(1, 'day').format('YYYY-MM-DD'));
  const handleToday = () => setSelectedDate(dayjs().format('YYYY-MM-DD'));

  // 월 캘린더 / 주간 뷰에서 날짜 선택 → 일간 뷰 전환
  const handleCalendarDateSelect = useCallback((date: string) => {
    setSelectedDate(date);
    setViewMode('daily');
  }, []);

  // 월 이동 핸들러
  const handlePrevMonth = useCallback(() => setCurrentMonth((prev) => prev.subtract(1, 'month')), []);
  const handleNextMonth = useCallback(() => setCurrentMonth((prev) => prev.add(1, 'month')), []);
  const handleMonthToday = useCallback(() => setCurrentMonth(dayjs().startOf('month')), []);

  // 선택한 날짜의 일정. 편집 중인 일정은 저장 전 변경사항을 바로 보여준다
  const dayItems = items
    .filter((item) => item.date === selectedDate)
    .map((item) => (editingItem?.id === item.id ? { ...item, ...editingItem } as TodoItem : item));

  const openModal = (mode: TodoModalMode, item: TodoDraft) => {
    setModalMode(mode);
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const discardModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const handleOpenNewModal = (startHour: number) => openModal('create', createDraft(selectedDate, startHour));

  const handleToggleCompleted = (id: string, e: ChangeEvent) => {
    e.stopPropagation();
    saveItems(items.map((it) => (it.id === id ? { ...it, completed: !it.completed } : it)));
  };

  // 드래그를 끝내며 발생한 클릭이면 상세 보기를 열지 않는다
  const handleViewDetail = (item: TodoItem, e: MouseEvent) => {
    e.stopPropagation();
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      return;
    }
    openModal('detail', { ...item });
  };

  const handleEditItem = (item: TodoItem, e: MouseEvent) => {
    e.stopPropagation();
    wasDraggedRef.current = false;
    openModal('edit', { ...item });
  };

  const handleSaveModal = () => {
    if (!editingItem?.title?.trim()) {
      alert('제목을 입력해 주세요.');
      return;
    }

    const savedItem = buildItemFromDraft(editingItem, selectedDate);
    saveItems(
      editingItem.id
        ? items.map((it) => (it.id === savedItem.id ? savedItem : it))
        : [...items, savedItem],
    );
    discardModal();
  };

  /** 사용자가 취소하면 false */
  const confirmAndDelete = (id: string): boolean => {
    if (!confirm('이 일정을 삭제하시겠습니까?')) return false;
    saveItems(items.filter((it) => it.id !== id));
    return true;
  };

  const handleDeleteModal = () => {
    if (!editingItem?.id) return;
    if (confirmAndDelete(editingItem.id)) discardModal();
  };

  const handleDeleteItem = (id: string, e: MouseEvent) => {
    e.stopPropagation();
    if (confirmAndDelete(id) && editingItem?.id === id) discardModal();
  };

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // 포인터 기반 드래그 시작 (시간 이동 & 리사이즈)
  const handleDragStart = (e: ReactPointerEvent, item: TodoItem, type: DragType) => {
    e.stopPropagation();
    wasDraggedRef.current = false;
    setDrag({
      id: item.id,
      type,
      startY: e.clientY,
      initialRange: { startHour: item.startHour, endHour: item.endHour },
    });
  };

  // 블록 밖으로 나가도 드래그가 이어지도록 window에서 포인터를 추적한다
  useEffect(() => {
    if (!drag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const deltaY = e.clientY - drag.startY;
      // 드래그 임계값 초과 시 드래그 상태 추적
      if (Math.abs(deltaY) > DRAG_THRESHOLD_PX) wasDraggedRef.current = true;

      // 드래그 범위 계산
      const range = getDraggedRange(drag.type, drag.initialRange, deltaY);
      setEditingItem((prev) => (prev?.id === drag.id ? { ...prev, ...range } : prev));
      setItems((prev) => prev.map((it) => (it.id === drag.id ? { ...it, ...range } : it)));
    };

    const handlePointerUp = () => {
      setDrag(null);
      saveItems(itemsRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [drag, setItems, saveItems]);

  return (
    <div className="todo-calendar-panel card">
      {/* 캘린더 패널 헤더 */}
      <div className="todo-panel-header">
        <div className="todo-panel-title-group">
          <span className="todo-panel-icon">📅</span>
          <h3 className="todo-panel-title">Todo & 일정 관리</h3>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm todo-add-btn"
          onClick={() => handleOpenNewModal(NEW_ITEM_START_HOUR)}
        >
          + 일정 추가
        </button>
      </div>

      <TodoViewTabs viewMode={viewMode} onChange={setViewMode} />

      {/* 일간 뷰: 날짜 컨트롤 바 */}
      {viewMode === 'daily' && (
        <div className="todo-date-nav">
          <button type="button" className="btn btn-secondary btn-xs" onClick={handleToday}>
            오늘
          </button>
          <div className="todo-date-arrows">
            <button type="button" className="btn btn-secondary btn-icon-xs" onClick={handlePrevDay}>
              ‹
            </button>
            <button type="button" className="btn btn-secondary btn-icon-xs" onClick={handleNextDay}>
              ›
            </button>
          </div>
          <span className="todo-current-date-label">
            {dayjs(selectedDate).format('YYYY년 M월 D일 (ddd)')}
          </span>
        </div>
      )}

      {viewMode === 'daily' && (
        <TodoTimeline
          containerRef={gridBodyRef}
          items={dayItems}
          draft={isModalOpen && editingItem && !editingItem.id ? editingItem : null}
          draggingId={drag?.id ?? null}
          onSlotClick={handleOpenNewModal}
          actions={{
            onDragStart: handleDragStart,
            onViewDetail: handleViewDetail,
            onEdit: handleEditItem,
            onDelete: handleDeleteItem,
            onToggleCompleted: handleToggleCompleted,
          }}
        />
      )}

      {/* 월간 캘린더 뷰 */}
      {viewMode === 'monthly' && (
        <MonthCalendarView
          currentMonth={currentMonth}
          items={items}
          onSelectDate={handleCalendarDateSelect}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onToday={handleMonthToday}
        />
      )}

      {/* 주간 요약 뷰 */}
      {viewMode === 'weekly' && (
        <WeeklySummaryView
          items={items}
          onSelectDate={handleCalendarDateSelect}
        />
      )}

      {isModalOpen && editingItem && !drag && (
        <TodoEventModal
          mode={modalMode}
          item={editingItem}
          selectedDate={selectedDate}
          onChange={setEditingItem}
          onEdit={() => setModalMode('edit')}
          onSave={handleSaveModal}
          onDelete={handleDeleteModal}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
