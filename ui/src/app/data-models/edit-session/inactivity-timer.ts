const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

export interface InactivityTimerOptions {
  timeoutMs: number;
  warningMs: number;
  /** Called with the time at which the timer expires unless `keepAlive()` is called. */
  onWarning: (expiresAt: number) => void;
  onExpired: () => void;
}

/**
 * Decides by comparing timestamps, timers only trigger the check. They are delayed in background tabs and do not run
 * while the computer sleeps.
 */
export class InactivityTimer {
  private lastActivity = Date.now();
  private warned = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly target: EventTarget, private readonly options: InactivityTimerOptions) {
  }

  start(): void {
    this.lastActivity = Date.now();
    this.warned = false;
    ACTIVITY_EVENTS.forEach(type => this.target.addEventListener(type, this.onActivity, { capture: true, passive: true }));
    this.check();
  }

  stop(): void {
    clearTimeout(this.timer);
    ACTIVITY_EVENTS.forEach(type => this.target.removeEventListener(type, this.onActivity, { capture: true }));
  }

  keepAlive(): void {
    if (this.idleTime() < this.options.timeoutMs + this.options.warningMs) {
      this.lastActivity = Date.now();
      this.warned = false;
    }
    this.check();
  }

  private readonly onActivity = (): void => {
    if (this.idleTime() >= this.options.timeoutMs) {
      this.check();
    } else {
      this.lastActivity = Date.now();
    }
  };

  private idleTime(): number {
    return Date.now() - this.lastActivity;
  }

  private check(): void {
    clearTimeout(this.timer);
    const { timeoutMs, warningMs, onWarning, onExpired } = this.options;
    const idle = this.idleTime();

    if (idle >= timeoutMs + warningMs) {
      this.stop();
      onExpired();
      return;
    }

    if (idle < timeoutMs) {
      this.timer = setTimeout(() => this.check(), timeoutMs - idle);
      return;
    }

    this.timer = setTimeout(() => this.check(), timeoutMs + warningMs - idle);
    if (!this.warned) {
      this.warned = true;
      onWarning(this.lastActivity + timeoutMs + warningMs);
    }
  }
}
