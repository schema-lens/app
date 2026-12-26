import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatListItem, MatNavList } from '@angular/material/list';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { SidebarCloseDirective } from '../../../core/layouts/sidebar-close.directive';

interface AdminNavEntry {
  labelKey: string;
  routerLink: string[];
}

@Component({
  selector: 'app-admin-nav',
  templateUrl: './admin-nav.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatNavList,
    MatListItem,
    RouterLinkActive,
    TranslatePipe,
    RouterLink,
    SidebarCloseDirective,
  ],
})
export class AdminNavComponent {
  readonly ENTRIES: AdminNavEntry[] = [
    { labelKey: 'ADMIN.USERS.LABEL', routerLink: ['/admin', 'users'] },
    { labelKey: 'HELP.FAQ_LABEL', routerLink: ['/admin', 'faq'] },
    { labelKey: 'ADMIN.BACKUP.LABEL', routerLink: ['/admin', 'backup'] },
    { labelKey: 'ADMIN.SETTINGS.LABEL', routerLink: ['/admin', 'settings'] },
    { labelKey: 'ADMIN.MODELER_SETTINGS.LABEL', routerLink: ['/admin', 'modeler-settings'] },
  ];
}
