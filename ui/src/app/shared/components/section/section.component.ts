import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkAccordionItem } from '@angular/cdk/accordion';
import { MatIcon } from '@angular/material/icon';

type SectionSize = 'small' | 'medium' | 'large';
type SectionLevel = 3 | 4 | 5;

const SECTION_SIZE_TO_LEVEL: Record<SectionSize, SectionLevel> = {
  'small': 5,
  'medium': 4,
  'large': 3,
};

@Component({
  selector: 'app-section',
  host: { class: 'section' },
  template: `
    <div
      cdkAccordionItem #item="cdkAccordionItem" [expanded]="expanded()"
      class="section__header"
      [class.section__header--small]="size() === 'small'"
      [class.section__header--large]="size() === 'large'"
      [class.section__header--danger]="variant() === 'danger'"
    >
      <ng-template #heading>
        <button
          type="button"
          class="section__header__toggle"
          [attr.aria-expanded]="item.expanded"
          (click)="item.toggle()"
        >
          @if (icon()) {
            <mat-icon class="section__header__icon">{{ icon() }}</mat-icon>
          }
          <span>{{ title() }}</span>
          <mat-icon class="section__header__chevron">keyboard_arrow_down</mat-icon>
        </button>
      </ng-template>

      @switch (headingLevel()) {
        @case (3) { <h3 class="section__header__title"><ng-container [ngTemplateOutlet]="heading" /></h3> }
        @case (4) { <h4 class="section__header__title"><ng-container [ngTemplateOutlet]="heading" /></h4> }
        @case (5) { <h5 class="section__header__title"><ng-container [ngTemplateOutlet]="heading" /></h5> }
      }

      <div class="section__header__actions"><ng-content select="[sectionAction]" /></div>
    </div>

    <div [hidden]="!item.expanded"><ng-content /></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkAccordionItem, MatIcon, NgTemplateOutlet],
})
export class SectionComponent {
  title = input.required<string>();
  icon = input<string>();
  size = input<SectionSize>('medium');
  variant = input<'default' | 'danger'>('default');
  level = input<SectionLevel>();
  expanded = input<boolean>(true);

  headingLevel = computed(() => this.level() ?? SECTION_SIZE_TO_LEVEL[this.size()]);
}
