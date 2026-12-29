// One order of undoing for a page: text, handwriting and marks are undone in the order they were done.
export interface Step { undo(): unknown; redo(): unknown }
export class Timeline {
  private steps: Step[] = [];
  private at = 0;
  private running = false;
  private readonly told: () => void;
  constructor(told: () => void = () => {}) { this.told = told; }
  record(step: Step): void {
    if (this.running) return;
    this.steps.splice(this.at, Infinity, step);
    if (this.steps.length > 1000) this.steps.shift();
    this.at = this.steps.length;
    this.told();
  }
  get canUndo(): boolean { return this.at > 0; }
  get canRedo(): boolean { return this.at < this.steps.length; }
  private run(work: () => unknown): boolean { this.running = true; try { work(); } finally { this.running = false; } this.told(); return true; }
  undo(): boolean { return this.canUndo && this.run(() => this.steps[--this.at]!.undo()); }
  redo(): boolean { return this.canRedo && this.run(() => this.steps[this.at++]!.redo()); }
  clear(): void { this.steps = []; this.at = 0; this.told(); }
}
