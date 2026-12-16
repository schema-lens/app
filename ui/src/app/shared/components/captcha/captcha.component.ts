import { ChangeDetectionStrategy, Component, forwardRef, inject, OnDestroy, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { pbkdf2, solveChallenge } from 'altcha/lib';
import { Subscription, switchMap, timer } from 'rxjs';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { CaptchaService } from './captcha.service';

type CaptchaState = 'VERIFY' | 'VERIFYING' | 'VERIFIED' | 'ERROR' | 'EXPIRED';

@Component({
  selector: 'app-captcha',
  templateUrl: './captcha.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatIcon, MatProgressSpinner, TranslatePipe],
  host: { class: 'captcha' },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CaptchaComponent), multi: true },
  ],
})
export class CaptchaComponent implements ControlValueAccessor, OnDestroy {
  private captchaService = inject(CaptchaService);
  private verification?: Subscription;
  private onChange: (value: string | null) => void = () => void 0;
  private onTouched: () => void = () => void 0;

  state = signal<CaptchaState>('VERIFY');
  disabled = signal(false);

  verify(): void {
    this.onTouched();
    this.state.set('VERIFYING');
    const controller = new AbortController();

    this.verification = this.captchaService.getChallenge().pipe(
      switchMap(async ({ challenge, serverTime }) => {
        const expiresAt = challenge.parameters.expiresAt;
        if (!expiresAt) {
          throw new Error('Invalid CAPTCHA challenge');
        }

        // measure the lifetime against the server's clock, so a skewed local clock doesn't expire it early
        const expiresLocally = new Date(Date.now() + expiresAt * 1000 - serverTime);
        const solution = await solveChallenge({ challenge, deriveKey: pbkdf2.deriveKey, controller });
        return { challenge, solution, expiresLocally };
      }),
      switchMap(({ challenge, solution, expiresLocally }) => {
        if (!solution) {
          throw new Error('Invalid CAPTCHA solution');
        }

        const { counter, derivedKey } = solution;
        this.state.set('VERIFIED');
        this.onChange(btoa(JSON.stringify({ challenge, solution: { counter, derivedKey } })));
        return timer(expiresLocally);
      }),
    ).subscribe({
      next: () => {
        this.state.set('EXPIRED');
        this.onChange(null);
      },
      error: () => this.state.set('ERROR'),
    });

    this.verification.add(() => controller.abort());
  }

  writeValue(value: string | null): void {
    if (!value) {
      this.verification?.unsubscribe();
      this.state.set('VERIFY');
    }
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  ngOnDestroy(): void {
    this.verification?.unsubscribe();
  }
}
