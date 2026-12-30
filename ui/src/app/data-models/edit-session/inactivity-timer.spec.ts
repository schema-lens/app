import { InactivityTimer } from './inactivity-timer';

describe('InactivityTimer', () => {
  const start = Date.UTC(2026, 11, 28, 12);
  let target: EventTarget;
  let onWarning: jest.Mock;
  let onExpired: jest.Mock;
  let timer: InactivityTimer;

  beforeEach(() => {
    jest.useFakeTimers({ now: start });
    target = new EventTarget();
    onWarning = jest.fn();
    onExpired = jest.fn();
    timer = new InactivityTimer(target, { timeoutMs: 10_000, warningMs: 5_000, onWarning, onExpired });
    timer.start();
  });

  afterEach(() => {
    timer.stop();
    jest.useRealTimers();
  });

  it('should warn after inactivity and then expire', () => {
    jest.advanceTimersByTime(9_999);
    expect(onWarning).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onWarning).toHaveBeenCalledWith(start + 15_000);
    jest.advanceTimersByTime(4_999);
    expect(onExpired).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('should postpone the warning when there is activity', () => {
    jest.advanceTimersByTime(8_000);
    target.dispatchEvent(new Event('keydown'));
    jest.advanceTimersByTime(9_999);
    expect(onWarning).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onWarning).toHaveBeenCalledTimes(1);
  });

  it('should ignore activity during the warning unless the user confirms it', () => {
    jest.advanceTimersByTime(12_000);
    target.dispatchEvent(new Event('pointermove'));
    jest.advanceTimersByTime(3_000);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('should start over when kept alive', () => {
    jest.advanceTimersByTime(12_000);
    timer.keepAlive();
    jest.advanceTimersByTime(9_999);
    expect(onExpired).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onWarning).toHaveBeenCalledTimes(2);
  });

  it('should expire at once when the computer wakes up from sleep', () => {
    jest.setSystemTime(start + 3_600_000);
    target.dispatchEvent(new Event('pointermove'));
    expect(onWarning).not.toHaveBeenCalled();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('should not be kept alive after it should have expired', () => {
    jest.advanceTimersByTime(12_000);
    jest.setSystemTime(start + 3_600_000);
    timer.keepAlive();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});
