import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe } from './core/translate/translate.pipe';
import { MatToolbar } from '@angular/material/toolbar';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { SidebarStateService } from './core/layouts/sidebar-state.service';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { isActive, Router, RouterLink } from '@angular/router';
import { AuthService } from './core/auth/auth.service';

@Component({
  selector: 'app-top-bar',
  template: `
    <mat-toolbar class="top-bar">
      @if (sidebarState.hasSidebar()) {
        <div class="top-bar__sidebar-toggle__wrapper">
          <button mat-icon-button (click)="toggleSidebar()">
            <mat-icon>menu</mat-icon>
          </button>
        </div>
      }

      <a class="top-bar__app-name" [routerLink]="homeLink()">{{ ('APP_TITLE' | translate)() }}</a>
      <a class="top-bar__app-name-short" [routerLink]="homeLink()">{{ ('APP_TITLE_SHORT' | translate)() }}</a>

      @if (authService.isAuthenticated()) {
        <nav class="top-bar__menu">
          @for (link of destinations; track link.path) {
            <a [routerLink]="link.path" [attr.aria-current]="link.active() ? 'page' : null">{{ (link.label | translate)() }}</a>
          }
        </nav>

        <button mat-icon-button class="top-bar__destinations" [matMenuTriggerFor]="menu">
          <mat-icon>apps</mat-icon>
        </button>
        <mat-menu #menu="matMenu">
          @for (link of destinations; track link.path) {
            <a mat-menu-item [routerLink]="link.path">
              <mat-icon>{{ link.active() ? 'check' : link.icon }}</mat-icon>
              {{ (link.label | translate)() }}
            </a>
          }
        </mat-menu>
      }
      <div class="top-bar__separator"></div>
      <ng-content />
    </mat-toolbar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatToolbar, TranslatePipe, MatIcon, MatIconButton, RouterLink, MatMenu, MatMenuItem, MatMenuTrigger],
})
export class TopBarComponent {
  private router = inject(Router);
  private models = isActive('/model', this.router, { paths: 'subset' });
  private modeler = isActive('/modeler', this.router, { paths: 'subset' });

  readonly destinations = [
    { path: '/project', label: 'LINKS.PROJECT', icon: 'folder_open', active: isActive('/project', this.router, { paths: 'subset' }) },
    { path: '/model', label: 'LINKS.MODEL', icon: 'schema', active: computed(() => this.models() || this.modeler()) },
  ];

  authService = inject(AuthService);
  sidebarState = inject(SidebarStateService);
  homeLink = computed(() => this.authService.isAuthenticated() ? ['/project'] : ['/login']);

  toggleSidebar(): void {
    if (this.sidebarState.isOpen()) {
      this.sidebarState.close();
    } else {
      this.sidebarState.open();
    }
  }
}
