import type {FinanceState} from '../types/finance';
import {parseImportedState} from './financeEngine';
import {createSeedState} from './seedData';

const STORAGE_KEY = 'finance_os_state_v1';

export function loadFinanceState(): FinanceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveFinanceState(seed);
      return seed;
    }
    const {state} = parseImportedState(raw);
    if (state) return state;
  } catch {
    // Fallback to seed state if storage is unavailable
  }
  return createSeedState();
}

export function saveFinanceState(state: FinanceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetFinanceStateToSeed(): FinanceState {
  const seed = createSeedState();
  saveFinanceState(seed);
  return seed;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
