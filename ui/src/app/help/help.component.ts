import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LayoutContentWithSidebarComponent } from '../core/layouts/layout-content-with-sidebar.component';
import { RouterOutlet } from '@angular/router';
import { ContentCardComponent } from '../shared/components/content-card/content-card.component';
import { HelpNavComponent } from './components/help-nav/help-nav.component';

@Component({
  selector: 'app-help',
  templateUrl: './help.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LayoutContentWithSidebarComponent,
    RouterOutlet,
    ContentCardComponent,
    HelpNavComponent,
  ],
})
export class HelpComponent {
}
