import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MarkdownComponent } from 'ngx-markdown';
import { provideAppMarkdown } from '../../../core/markdown/markdown.config';

@Component({
  selector: 'app-markdown-view',
  host: {
    class: 'markdown-view',
    '[class.markdown-view--inline]': 'inline()',
  },
  template: `
    @if (inline()) {
      <span markdown [inline]="true" [data]="text()"></span>
    } @else {
      <div markdown [data]="text()"></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MarkdownComponent],
  providers: [provideAppMarkdown()],
})
export class MarkdownViewComponent {
  text = input.required<string>();
  inline = input(false, { transform: booleanAttribute });
}
