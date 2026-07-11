import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
  generateId,
  blockSelector,
  restoreHighlightRange,
  BLOCK_TAGS,
  HIGHLIGHT_COLORS,
  type HighlightColor,
  type IframeHighlightObj,
  type AnnotatorIframeWindow,
} from '../lib/annotate-utils';
import type { HighlightAnnotation } from '../services/schemas';

interface UseHighlightToolsParams {
  iframeDocRef: RefObject<Document | null>;
  iframeWinRef: RefObject<Window | null>;
  pushCommand: (cmd: { undo: () => void; redo: () => void }) => void;
}

export function useHighlightTools({ iframeDocRef, iframeWinRef, pushCommand }: UseHighlightToolsParams) {
  const [highlights, setHighlights] = useState<HighlightAnnotation[]>([]);
  const [activeColor, setActiveColor] = useState<HighlightColor>('yellow');
  const [hasPendingSelection, setHasPendingSelection] = useState(false);
  const pendingRangeRef = useRef<Range | null>(null);
  const liveHighlightsRef = useRef<Map<string, IframeHighlightObj>>(new Map());

  /** Called by the selection listener (wired in useIframeAnnotator). */
  const handleSelectionChange = useCallback((range: Range | null) => {
    pendingRangeRef.current = range;
    setHasPendingSelection(range !== null);
  }, []);

  const commitHighlight = useCallback(() => {
    const range = pendingRangeRef.current;
    const iframeWin = iframeWinRef.current as (Window & AnnotatorIframeWindow) | null;
    if (!range || !iframeWin) return;

    const exact = range.toString();
    if (!exact.trim()) return;

    const startNode = range.startContainer;
    const endNode = range.endContainer;
    const prefix =
      startNode.nodeType === Node.TEXT_NODE
        ? (startNode.textContent ?? '').slice(Math.max(0, range.startOffset - 32), range.startOffset)
        : '';
    const suffix =
      endNode.nodeType === Node.TEXT_NODE
        ? (endNode.textContent ?? '').slice(range.endOffset, range.endOffset + 32)
        : '';

    let blockEl: Element | null =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as Element)
        : range.commonAncestorContainer.parentElement;
    while (blockEl && !BLOCK_TAGS.has(blockEl.tagName)) blockEl = blockEl.parentElement;
    const sel = blockEl ? blockSelector(blockEl) : 'body';

    const key = `hl-${activeColor}`;
    let hl = liveHighlightsRef.current.get(key);
    if (!hl) {
      hl = new iframeWin.Highlight(range);
      iframeWin.CSS.highlights.set(key, hl);
      liveHighlightsRef.current.set(key, hl);
    } else {
      hl.add(range);
    }

    const windowSelection = iframeWin.getSelection();
    if (windowSelection) windowSelection.removeAllRanges();
    pendingRangeRef.current = null;
    setHasPendingSelection(false);

    const newId = generateId();
    const capturedRange = range;
    const capturedKey = key;
    const capturedHighlight: HighlightAnnotation = {
      type: 'highlight',
      id: newId,
      color: activeColor,
      text: exact,
      selector: { exact, prefix, suffix, blockSelector: sel },
    };

    pushCommand({
      undo: () => {
        const hlObj = liveHighlightsRef.current.get(capturedKey);
        if (hlObj) hlObj.delete(capturedRange);
        setHighlights((prev) => prev.filter((h) => h.id !== newId));
      },
      redo: () => {
        let hlObj = liveHighlightsRef.current.get(capturedKey);
        if (!hlObj) {
          hlObj = new iframeWin.Highlight(capturedRange);
          iframeWin.CSS.highlights.set(capturedKey, hlObj);
          liveHighlightsRef.current.set(capturedKey, hlObj);
        } else {
          hlObj.add(capturedRange);
        }
        setHighlights((prev) =>
          prev.some((h) => h.id === newId) ? prev : [...prev, capturedHighlight],
        );
      },
    });

    setHighlights((prev) => [...prev, capturedHighlight]);
  }, [activeColor, iframeWinRef, pushCommand]);

  /**
   * Restore saved highlights after iframe reload.
   * Safe to call once iframeDocRef and iframeWinRef are populated (i.e. from onRestored).
   */
  const restoreHighlights = useCallback((anns: HighlightAnnotation[]) => {
    const iframeDoc = iframeDocRef.current;
    const iframeWin = iframeWinRef.current as (Window & AnnotatorIframeWindow) | null;
    if (!iframeDoc || !iframeWin) return;

    liveHighlightsRef.current.clear();
    for (const ann of anns) {
      const range = restoreHighlightRange(iframeDoc, ann);
      if (!range) continue;
      const key = `hl-${ann.color}`;
      let hl = liveHighlightsRef.current.get(key);
      if (!hl) {
        hl = new iframeWin.Highlight(range);
        iframeWin.CSS.highlights.set(key, hl);
        liveHighlightsRef.current.set(key, hl);
      } else {
        hl.add(range);
      }
    }
    setHighlights(anns);
  }, [iframeDocRef, iframeWinRef]);

  return {
    highlights,
    setHighlights,
    activeColor,
    setActiveColor,
    hasPendingSelection,
    pendingRangeRef,
    liveHighlightsRef,
    handleSelectionChange,
    commitHighlight,
    restoreHighlights,
    HIGHLIGHT_COLORS,
  };
}
