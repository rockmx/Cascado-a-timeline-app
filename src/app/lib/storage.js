'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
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
  // Guard against server-side rendering where window doesn't exist
  if (typeof window === 'undefined') return false;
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

/**
 * Safely remove an item from localStorage.
 * Handles SSR and any browser errors gracefully.
 */
function safeRemoveItem(key) {
  if (typeof window === 'undefined') return;
  try { localStorage.removeItem(key); } catch {}
}

/**
 * Returns the current timestamp as an ISO string.
 * Centralizes this logic so we don't repeat `new Date().toISOString()` everywhere.
 */
function now() {
  return new Date().toISOString();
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

  // Track whether this is the initial load so we don't write data back
  // to localStorage immediately after reading it (a wasted write).
  const isInitialLoad = useRef(true);

  // On mount: read saved timelines from localStorage into state
  useEffect(() => {
    setTimelines(loadIndex());
    setLoaded(true);
  }, []);

  // Whenever timelines change: save back to localStorage
  // (skip the first call which is just the initial load)
  useEffect(() => {
    if (!loaded) return;
    if (isInitialLoad.current) { isInitialLoad.current = false; return; }
    saveIndex(timelines);
  }, [timelines, loaded]);

  /** Create a new empty timeline and return its ID. */
  const createTimeline = useCallback((name, theme = 'sleek') => {
    const id = generateId();
    const meta = { id, name, lastEdited: now(), theme, taskCount: 0 };
    const emptyData = { tasks: [] };

    // Try to save the empty data file for this timeline
    if (!safeSetItem(`${TL_DATA_PREFIX}${id}`, JSON.stringify(emptyData))) {
      return ''; // Storage is full — abort
    }

    // Add to the front of the list (newest first)
    setTimelines(prev => [meta, ...prev]);
    return id;
  }, []);

  /** Delete a timeline: remove its data file and remove from index. */
  const deleteTimeline = useCallback((id) => {
    safeRemoveItem(`${TL_DATA_PREFIX}${id}`);
    setTimelines(prev => prev.filter(t => t.id !== id));
  }, []);

  /** Rename a timeline and update its lastEdited timestamp. */
  const renameTimeline = useCallback((id, newName) => {
    setTimelines(prev =>
      prev.map(t =>
        t.id === id ? { ...t, name: newName, lastEdited: now() } : t
      )
    );
  }, []);

  /**
   * Duplicate a timeline: copies both the metadata and the task data.
   * Reads from localStorage directly (not from React state) to avoid
   * stale closure bugs when multiple rapid actions happen.
   */
  const duplicateTimeline = useCallback((id) => {
    // Read fresh from storage to avoid stale state
    const freshIndex = loadIndex();
    const original = freshIndex.find(t => t.id === id);
    if (!original) return '';

    const newId = generateId();
    const meta = { ...original, id: newId, name: `${original.name} (copy)`, lastEdited: now() };

    // Copy the task data file
    const rawData = safeGetItem(`${TL_DATA_PREFIX}${id}`);
    if (rawData && !safeSetItem(`${TL_DATA_PREFIX}${newId}`, rawData)) {
      return ''; // Storage is full — abort
    }

    setTimelines(prev => [meta, ...prev]);
    return newId;
  }, []); // No dependency on `timelines` — reads from localStorage directly

  /** Update arbitrary metadata fields for a timeline. */
  const updateMeta = useCallback((id, updates) => {
    setTimelines(prev =>
      prev.map(t =>
        t.id === id ? { ...t, ...updates, lastEdited: now() } : t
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
 *
 * How it works:
 * 1. On mount, loads the task data for this timeline ID from localStorage.
 * 2. Whenever `data` changes, saves it back to localStorage automatically.
 * 3. If the number of tasks changes, also updates the task count in the
 *    timeline index (so the Dashboard cards show the correct count).
 */
export function useTimelineData(id) {
  const [data, setData] = useState({ tasks: [] });
  const [loaded, setLoaded] = useState(false);

  // Track the previous task count to avoid unnecessary index updates.
  // We only need to update the index when tasks are added or deleted,
  // not when a task is renamed or moved.
  const prevTaskCount = useRef(0);

  // On mount (or when ID changes): load this timeline's data from storage
  useEffect(() => {
    const loadedData = loadData(id);
    setData(loadedData);
    prevTaskCount.current = loadedData.tasks.length;
    setLoaded(true);
  }, [id]);

  // Auto-save: whenever data changes, write it to localStorage
  useEffect(() => {
    if (!loaded) return;
    saveData(id, data);

    // Only update the index if the number of tasks actually changed
    // (avoids an expensive read-parse-write cycle on every small edit)
    const currentCount = data.tasks.length;
    if (currentCount !== prevTaskCount.current) {
      prevTaskCount.current = currentCount;
      const raw = safeGetItem(TL_INDEX_KEY);
      if (raw) {
        try {
          const index = JSON.parse(raw);
          const updated = index.map(t =>
            t.id === id ? { ...t, taskCount: currentCount, lastEdited: now() } : t
          );
          safeSetItem(TL_INDEX_KEY, JSON.stringify(updated));
        } catch {}
      }
    }
  }, [data, loaded, id]);

  return { data, setData, loaded };
}
