import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { AuthService } from './core/auth/auth.service';
import { NgOptimizedImage } from '@angular/common';
import { TranslatePipe } from './core/translate/translate.pipe';

@Component({
  selector: 'app-error-404',
  template: `
    <div class="error-404">
      <div class="error-404__image">
        <img ngSrc="/static/img/404.png" fill priority alt="404">
      </div>
      <div>
        <h2>{{ ('404_LABEL' | translate)() }}</h2>
        <p>{{ ('404_DESCRIPTION' | translate)() }}</p>
        @if (auth.isAuthenticated()) {
          <a matButton="filled" routerLink="/project">{{ ('404_PROJECTS' | translate)() }}</a>
        } @else {
          <a matButton="filled" routerLink="/login">{{ ('AUTH.LOGIN_BUTTON' | translate)() }}</a>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButton,
    RouterLink,
    NgOptimizedImage,
    TranslatePipe,
  ],
})
export class Error404Component {
  auth = inject(AuthService);
}
