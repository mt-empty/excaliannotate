import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useDrawingTools } from '../hooks/useDrawingTools';

describe('useDrawingTools tool-state edge cases', () => {
  test('starts in select mode and supports mode changes when konva is unavailable', () => {
    const { result } = renderHook(() =>
      useDrawingTools({
        konvaStageRef: { current: null },
        konvaLayerRef: { current: null },
        iframeDocRef: { current: null },
        konvaReady: false,
        pushCommand: () => {},
      }),
    );

    expect(result.current.mode).toBe('select');

    act(() => {
      result.current.setMode('highlight');
    });

    expect(result.current.mode).toBe('highlight');
  });

  test('cancelDraw is a safe no-op when no active shape exists', () => {
    const { result } = renderHook(() =>
      useDrawingTools({
        konvaStageRef: { current: null },
        konvaLayerRef: { current: null },
        iframeDocRef: { current: null },
        konvaReady: false,
        pushCommand: () => {},
      }),
    );

    expect(result.current.cancelDraw()).toBe(false);
  });
});
