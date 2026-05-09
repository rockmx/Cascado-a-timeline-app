'use client';

import { useState, useEffect, useCallback } from 'react';
import { generateId } from './utils';

const TL_INDEX_KEY = 'cascado_index';
const TL_DATA_PREFIX = 'cascado_data_';

// ─── Helpers ─────────────────────────────────────────────────────────

function safeGetItem(key) {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') {
      alert('Storage is full. Delete unused timelines to free up space.');
    }
    return false;
  }
}

// ─── Timeline Index Hook (Dashboard) ─────────────────────────────────

function loadIndex() {
  const raw = safeGetItem(TL_INDEX_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveIndex(index) {
  safeSetItem(TL_INDEX_KEY, JSON.stringify(index));
}

/**
 * Hook to manage the list of all timelines (metadata only).
 * Used by the Dashboard screen.
 */
export function useTimelineIndex() {
  const [timelines, setTimelines] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setTimelines(loadIndex());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveIndex(timelines);
  }, [timelines, loaded]);

  const createTimeline = useCallback((name, theme = 'sleek') => {
    const id = generateId();
    const now = new Date().toISOString();
    const meta = { id, name, lastEdited: now, theme, taskCount: 0 };
    const emptyData = { tasks: [] };

    if (!safeSetItem(`${TL_DATA_PREFIX}${id}`, JSON.stringify(emptyData))) {
      return '';
    }

    setTimelines(prev => [meta, ...prev]);
    return id;
  }, []);

  const deleteTimeline = useCallback((id) => {
    try { localStorage.removeItem(`${TL_DATA_PREFIX}${id}`); } catch {}
    setTimelines(prev => prev.filter(t => t.id !== id));
  }, []);

  const renameTimeline = useCallback((id, newName) => {
    setTimelines(prev =>
      prev.map(t =>
        t.id === id ? { ...t, name: newName, lastEdited: new Date().toISOString() } : t
      )
    );
  }, []);

  const duplicateTimeline = useCallback((id) => {
    const original = timelines.find(t => t.id === id);
    if (!original) return '';

    const newId = generateId();
    const now = new Date().toISOString();
    const meta = { ...original, id: newId, name: `${original.name} (copy)`, lastEdited: now };

    const rawData = safeGetItem(`${TL_DATA_PREFIX}${id}`);
    if (rawData && !safeSetItem(`${TL_DATA_PREFIX}${newId}`, rawData)) {
      return '';
    }

    setTimelines(prev => [meta, ...prev]);
    return newId;
  }, [timelines]);

  const updateMeta = useCallback((id, updates) => {
    setTimelines(prev =>
      prev.map(t =>
        t.id === id ? { ...t, ...updates, lastEdited: new Date().toISOString() } : t
      )
    );
  }, []);

  return { timelines, loaded, createTimeline, deleteTimeline, renameTimeline, duplicateTimeline, updateMeta };
}

// ─── Timeline Data Hook (Editor) ─────────────────────────────────────

function loadData(id) {
  const raw = safeGetItem(`${TL_DATA_PREFIX}${id}`);
  return raw ? JSON.parse(raw) : { tasks: [] };
}

function saveData(id, data) {
  safeSetItem(`${TL_DATA_PREFIX}${id}`, JSON.stringify(data));
}

/**
 * Hook to manage the full task data for a single timeline.
 * Used by the Editor screen. Auto-saves on every change.
 */
export function useTimelineData(id) {
  const [data, setData] = useState({ tasks: [] });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setData(loadData(id));
    setLoaded(true);
  }, [id]);

  useEffect(() => {
    if (!loaded) return;
    saveData(id, data);

    // Also update task count in the index
    const raw = safeGetItem(TL_INDEX_KEY);
    if (raw) {
      try {
        const index = JSON.parse(raw);
        const updated = index.map(t =>
          t.id === id ? { ...t, taskCount: data.tasks.length, lastEdited: new Date().toISOString() } : t
        );
        safeSetItem(TL_INDEX_KEY, JSON.stringify(updated));
      } catch {}
    }
  }, [data, loaded, id]);

  return { data, setData, loaded };
}
