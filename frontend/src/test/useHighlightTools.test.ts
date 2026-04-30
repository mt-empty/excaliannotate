import { act, renderHook } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { useHighlightTools } from '../hooks/useHighlightTools';

class FakeHighlight {
  private ranges: Range[];

  constructor(...ranges: Range[]) {
    this.ranges = [...ranges];
  }

  add(range: Range) {
    this.ranges.push(range);
  }

  delete(range: Range) {
    const idx = this.ranges.indexOf(range);
    if (idx < 0) return false;
    this.ranges.splice(idx, 1);
    return true;
  }
}

describe('useHighlightTools edge cases', () => {
  test('commits highlight and supports undo/redo command semantics', () => {
    const iframeDoc = document.implementation.createHTMLDocument('iframe-doc');
    const p = iframeDoc.createElement('p');
    p.textContent = 'hello world';
    iframeDoc.body.appendChild(p);

    const range = iframeDoc.createRange();
    const textNode = p.firstChild as Text;
    range.setStart(textNode, 0);
    range.setEnd(textNode, 5);

    const removeAllRanges = vi.fn();
    const selection = {
      removeAllRanges,
    };

    const highlightsMap = new Map<string, FakeHighlight>();
    const iframeWin = {
      Highlight: FakeHighlight,
      CSS: {
        highlights: {
          set: (k: string, h: FakeHighlight) => highlightsMap.set(k, h),
          get: (k: string) => highlightsMap.get(k),
        },
      },
      getSelection: () => selection,
    } as unknown as Window;

    const commands: Array<{ undo: () => void; redo: () => void }> = [];

    const { result } = renderHook(() =>
      useHighlightTools({
        iframeDocRef: { current: iframeDoc },
        iframeWinRef: { current: iframeWin },
        pushCommand: (cmd) => commands.push(cmd),
      }),
    );

    act(() => {
      result.current.handleSelectionChange(range);
      result.current.commitHighlight();
    });

    expect(result.current.highlights).toHaveLength(1);
    expect(result.current.hasPendingSelection).toBe(false);
    expect(removeAllRanges).toHaveBeenCalled();
    expect(commands).toHaveLength(1);

    act(() => commands[0].undo());
    expect(result.current.highlights).toHaveLength(0);

    act(() => commands[0].redo());
    expect(result.current.highlights).toHaveLength(1);
  });
});
