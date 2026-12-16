import { computed } from '@angular/core';
import { Challenge } from 'altcha/lib';
import { MockBuilder, MockInstance, MockRender, ngMocks } from 'ng-mocks';
import { of } from 'rxjs';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { CaptchaService } from './captcha.service';
import { CaptchaComponent } from './captcha.component';

jest.mock('altcha/lib', () => ({
  pbkdf2: { deriveKey: jest.fn() },
  solveChallenge: jest.fn(async () => ({ counter: 1, derivedKey: 'key' })),
}));

describe('CaptchaComponent', () => {
  ngMocks.faster();
  MockInstance.scope();

  const serverNow = Date.UTC(2026, 11, 16, 12, 0, 0);
  const lifetimeSeconds = 300;

  beforeAll(() => MockBuilder(CaptchaComponent)
    .mock(TranslatePipe, v => computed(() => v))
    .mock(CaptchaService));

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('should expire after the server lifetime even when the local clock runs ahead', async () => {
    jest.setSystemTime(serverNow + 6 * 60_000);
    MockInstance(CaptchaService, 'getChallenge', () => of({
      challenge: { parameters: { expiresAt: serverNow / 1000 + lifetimeSeconds } } as Challenge,
      serverTime: serverNow,
    }));
    const component = MockRender(CaptchaComponent).point.componentInstance;

    component.verify();
    await jest.advanceTimersByTimeAsync(0);
    expect(component.state()).toEqual('VERIFIED');

    await jest.advanceTimersByTimeAsync((lifetimeSeconds - 1) * 1000);
    expect(component.state()).toEqual('VERIFIED');

    await jest.advanceTimersByTimeAsync(2000);
    expect(component.state()).toEqual('EXPIRED');
  });
});
