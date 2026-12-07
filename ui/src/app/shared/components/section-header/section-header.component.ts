import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatIcon } from '@angular/material/icon';

export type SectionHeaderSize = 'small' | 'medium' | 'large';
export type SectionHeaderVariant = 'default' | 'danger';
export type SectionHeaderLevel = 2 | 3 | 4 | 5 | 6;

export const SECTION_HEADER_SIZE_TO_LEVEL: Record<SectionHeaderSize, SectionHeaderLevel> = {
  'small': 5,
  'medium': 4,
  'large': 3,
};

@Component({
  selector: 'app-section-header',
  host: {
    class: 'section-header',
    '[class.section-header--small]': `size() === 'small'`,
    '[class.section-header--medium]': `size() === 'medium'`,
    '[class.section-header--large]': `size() === 'large'`,
    '[class.section-header--danger]': `variant() === 'danger'`,
  },
  template: `
    <ng-template #heading>
      @if (icon()) {
        <mat-icon class="section-header__icon">{{ icon() }}</mat-icon>
      }
      <span>{{ title() }}</span>
    </ng-template>

    @switch (headingLevel()) {
      @case (2) { <h2 class="section-header__title"><ng-container [ngTemplateOutlet]="heading" /></h2> }
      @case (3) { <h3 class="section-header__title"><ng-container [ngTemplateOutlet]="heading" /></h3> }
      @case (4) { <h4 class="section-header__title"><ng-container [ngTemplateOutlet]="heading" /></h4> }
      @case (5) { <h5 class="section-header__title"><ng-container [ngTemplateOutlet]="heading" /></h5> }
      @case (6) { <h6 class="section-header__title"><ng-container [ngTemplateOutlet]="heading" /></h6> }
    }

    <div class="section-header__actions"><ng-content /></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIcon, NgTemplateOutlet],
})
export class SectionHeaderComponent {
  title = input.required<string>();
  icon = input<string>();
  size = input<SectionHeaderSize>('medium');
  variant = input<SectionHeaderVariant>('default');
  level = input<SectionHeaderLevel>();

  headingLevel = computed(() => this.level() ?? SECTION_HEADER_SIZE_TO_LEVEL[this.size()]);
}
