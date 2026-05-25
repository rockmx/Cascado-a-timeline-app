'use client';

import { useEffect, useState } from 'react';

const DEFAULT_THEME = 'sleek';
const THEME_KEY = 'cascado_global_theme';

function getSavedTheme() {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  return localStorage.getItem(THEME_KEY) || DEFAULT_THEME;
}

export function useGlobalTheme() {
  const [globalTheme, setGlobalTheme] = useState(getSavedTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', globalTheme);
    localStorage.setItem(THEME_KEY, globalTheme);
  }, [globalTheme]);

  const toggleTheme = () => setGlobalTheme(theme => theme === 'sleek' ? 'poppy' : 'sleek');

  return { globalTheme, toggleTheme };
}
