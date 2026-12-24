import { describe, expect, it, vi } from 'vitest';
import { compose, History } from '../annotate/history';

/** Appends to a list, as a command that has already been applied. */
function append(list: string[], item: string) {
  list.push(item);
  return { undo: () => void list.pop(), redo: () => void list.push(item) };
}

describe('History', () => {
  it('undoes and redoes in order', () => {
    const list: string[] = [];
    const history = new History();
    history.push(append(list, 'a'));
    history.push(append(list, 'b'));
    history.undo();
    expect(list).toEqual(['a']);
    history.undo();
    history.undo(); // nothing left
    expect(list).toEqual([]);
    expect(history.canUndo).toBe(false);
    history.redo();
    history.redo();
    expect(list).toEqual(['a', 'b']);
    expect(history.canRedo).toBe(false);
  });

  it('discards redo history after a new action', () => {
    const list: string[] = [];
    const history = new History();
    history.push(append(list, 'a'));
    history.undo();
    history.push(append(list, 'b'));
    history.redo();
    expect(list).toEqual(['b']);
  });

  it('is dirty whenever the state differs from the last save', () => {
    const list: string[] = [];
    const history = new History();
    expect(history.isDirty).toBe(false);
    history.push(append(list, 'a'));
    history.markSaved(history.startSaving());
    expect(history.isDirty).toBe(false);
    history.undo();
    expect(history.isDirty).toBe(true);
    history.redo();
    expect(history.isDirty).toBe(false);
  });

  it('stays dirty when an edit lands while saving', () => {
    const list: string[] = [];
    const history = new History();
    history.push(append(list, 'a'));
    const saving = history.startSaving();
    history.push(append(list, 'b'));
    history.markSaved(saving);
    expect(history.isDirty).toBe(true);
    history.undo();
    expect(history.isDirty).toBe(false);
  });

  it('stays dirty after a save that was never confirmed, even when undone', () => {
    const history = new History();
    history.push(append([], 'a'));
    history.startSaving();
    history.undo();
    expect(history.isDirty).toBe(true);
    history.markSaved(history.startSaving());
    expect(history.isDirty).toBe(false);
  });

  it('reports every change', () => {
    const onChange = vi.fn();
    const history = new History(onChange);
    history.push(append([], 'a'));
    history.undo();
    history.redo();
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});

describe('compose', () => {
  it('undoes in reverse and redoes in order', () => {
    const log: string[] = [];
    const step = (n: string) => ({ undo: () => void log.push(`-${n}`), redo: () => void log.push(`+${n}`) });
    const both = compose([step('a'), step('b')]);
    both.undo();
    both.redo();
    expect(log).toEqual(['-b', '-a', '+a', '+b']);
  });
});
