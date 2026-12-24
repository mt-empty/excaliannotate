/** A change that has already been applied and can be reversed. */
export interface Command {
  undo: () => void;
  redo: () => void;
}

/** Bundle commands, in the order they were applied, into a single undo step. */
export function compose(commands: Command[]): Command {
  return {
    undo: () => {
      for (const c of [...commands].reverse()) c.undo();
    },
    redo: () => {
      for (const c of commands) c.redo();
    },
  };
}

/** Undo/redo stack that also knows whether the current state has been saved. */
export class History {
  private done: Command[] = [];
  private undone: Command[] = [];
  /** The position the server has, or 'unknown' if a save may or may not have reached it. */
  private saved: Command | undefined | 'unknown' = undefined;
  private onChange: () => void;

  constructor(onChange: () => void = () => {}) {
    this.onChange = onChange;
  }

  get canUndo() {
    return this.done.length > 0;
  }

  get canRedo() {
    return this.undone.length > 0;
  }

  get isDirty() {
    return this.position() !== this.saved;
  }

  /** Record a change that has already been applied. */
  push(command: Command) {
    this.done.push(command);
    this.undone = [];
    this.onChange();
  }

  undo() {
    const command = this.done.pop();
    if (!command) return;
    command.undo();
    this.undone.push(command);
    this.onChange();
  }

  redo() {
    const command = this.undone.pop();
    if (!command) return;
    command.redo();
    this.done.push(command);
    this.onChange();
  }

  private position(): Command | undefined {
    return this.done.at(-1);
  }

  /**
   * Call before sending the current state, and pass the result to `markSaved` once the server
   * confirms it. Until then everything counts as unsaved: a failed request may still have been stored.
   */
  startSaving(): Command | undefined {
    const position = this.position();
    this.saved = 'unknown';
    return position;
  }

  markSaved(position: Command | undefined) {
    this.saved = position;
    this.onChange();
  }
}
