import { act, renderHook } from '@testing-library/react';
import { useColorMode } from './useColorMode';

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '<meta name="theme-color" content="" />';
  document.documentElement.removeAttribute('data-theme');
});

test('defaults to dark and mirrors the mode onto the document', () => {
  const { result } = renderHook(() => useColorMode());
  expect(result.current[0]).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(document.documentElement.style.colorScheme).toBe('dark');
  expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#121719');
});

test('toggling switches modes and remembers the choice', () => {
  const { result } = renderHook(() => useColorMode());
  act(() => result.current[1]());
  expect(result.current[0]).toBe('light');
  expect(localStorage.getItem('chromatify-theme')).toBe('light');
  expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#f0f0e9');

  const { result: next } = renderHook(() => useColorMode());
  expect(next.current[0]).toBe('light');
});

test('an unknown stored value falls back to dark', () => {
  localStorage.setItem('chromatify-theme', 'sepia');
  const { result } = renderHook(() => useColorMode());
  expect(result.current[0]).toBe('dark');
});

test('theme switching still works when storage throws', () => {
  const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  try {
    const { result } = renderHook(() => useColorMode());
    expect(result.current[0]).toBe('dark');
    act(() => result.current[1]());
    expect(result.current[0]).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  } finally {
    getItem.mockRestore();
    setItem.mockRestore();
  }
});
