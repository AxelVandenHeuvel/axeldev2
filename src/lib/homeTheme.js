import { useSyncExternalStore } from 'react'

/**
 * The home page's hidden dark mode. The choice is remembered in this browser.
 * index.html reads the same storage key before the app boots, so a dark home
 * page never flashes cream on load; keep STORAGE_KEY and NIGHT in step with it.
 */
export const STORAGE_KEY = 'home-dark'
export const CREAM = '#f2ebe0'
export const NIGHT = '#050914'

const listeners = new Set()

function read() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

let dark = read()

export function setHomeDark(value) {
  dark = value
  try {
    if (value) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked (private mode): the choice lasts for this visit only.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useHomeDark() {
  return useSyncExternalStore(subscribe, () => dark, () => false)
}
