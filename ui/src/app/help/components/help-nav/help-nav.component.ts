import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatListItem, MatNavList } from '@angular/material/list';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { SidebarCloseDirective } from '../../../core/layouts/sidebar-close.directive';

interface HelpNavEntry {
  labelKey: string;
  routerLink: string[];
}

@Component({
  selector: 'app-help-nav',
  templateUrl: './help-nav.component.html',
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
export class HelpNavComponent {
  readonly ENTRIES: HelpNavEntry[] = [
    { labelKey: 'HELP.FAQ_LABEL', routerLink: ['/help', 'faq'] },
    { labelKey: 'HELP.LICENSES_LABEL', routerLink: ['/help', 'licenses'] },
  ];
}
