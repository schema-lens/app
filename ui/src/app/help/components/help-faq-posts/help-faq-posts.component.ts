import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FaqPost } from '../../models/faq-post.model';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { MarkdownViewComponent } from '../../../shared/components/markdown-view/markdown-view.component';

@Component({
  selector: 'app-help-faq-posts',
  templateUrl: './help-faq-posts.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SectionComponent,
    MarkdownViewComponent,
  ],
})
export class HelpFaqPostsComponent {
  faqPosts = input.required<FaqPost[]>();
}
