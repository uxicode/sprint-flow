'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TodoItem } from '../types';

const STORAGE_KEY = 'sprintflow_todo_events';

function writeLocalItems(items: TodoItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function readLocalItems(): TodoItem[] {
  if (typeof window === 'undefined') return [];
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return [];

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Todo 저장 데이터 파싱 실패:', e);
    return [];
  }
}

/** 서버에 저장된 일정. 응답이 실패거나 비어 있으면 null */
async function fetchServerItems(): Promise<TodoItem[] | null> {
  const res = await fetch('/api/todo');
  if (!res.ok) return null;
  const { success, data } = await res.json();
  return success && Array.isArray(data) && data.length > 0 ? data : null;
}

/** 일정 목록. 서버 파일(data/todos.json)과 로컬 스토리지에 함께 저장한다. */
export function useTodoItems() {
  const [items, setItems] = useState<TodoItem[]>(readLocalItems);

  useEffect(() => {
    const syncFromServer = async () => {
      try {
        const serverItems = await fetchServerItems();
        if (!serverItems) return;
        setItems(serverItems);
        writeLocalItems(serverItems);
      } catch (err) {
        console.warn('서버 data/todos.json 로드 미적용 (로컬 스토리지 사용 중):', err);
      }
    };
    syncFromServer();
  }, []);

  const saveItems = useCallback(async (newItems: TodoItem[]) => {
    setItems(newItems);
    writeLocalItems(newItems);
    try {
      await fetch('/api/todo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItems),
      });
    } catch (err) {
      console.warn('서버 파일 저장 불가 (로컬 스토리지 데이터 유지됨):', err);
    }
  }, []);

  return { items, setItems, saveItems };
}
