import {
  createEnvironmentInjector,
  DestroyRef,
  EnvironmentInjector,
  inject,
  Injectable,
  InjectionToken,
  Provider,
  SecurityContext,
} from '@angular/core';
import { MARKED_EXTENSIONS, MARKED_OPTIONS, MarkdownService, provideMarkdown, SANITIZE } from 'ngx-markdown';
import { escapeHtml } from '../escape-html.fn';

type MarkedExtension = typeof MARKED_EXTENSIONS extends InjectionToken<infer T> ? T : never;

const kbdExtension: MarkedExtension = {
  extensions: [
    {
      name: 'kbd',
      level: 'inline',
      start: src => src.indexOf('[['),
      tokenizer: src => {
        const match = /^\[\[([^\]\n]+?)]]/.exec(src);
        return match ? { type: 'kbd', raw: match[0], text: match[1].trim() } : undefined;
      },
      renderer: token => `<kbd>${escapeHtml(token['text'])}</kbd>`,
    },
  ],
};

const escapeRawHtmlExtension: MarkedExtension = {
  renderer: {
    html: ({ text }) => escapeHtml(text),
  },
};

const MARKDOWN_PROVIDERS = provideMarkdown({
  markedOptions: { provide: MARKED_OPTIONS, useValue: { gfm: true, breaks: true } },
  markedExtensions: [
    { provide: MARKED_EXTENSIONS, useValue: kbdExtension, multi: true },
    { provide: MARKED_EXTENSIONS, useValue: escapeRawHtmlExtension, multi: true },
  ],
  sanitize: { provide: SANITIZE, useValue: SecurityContext.HTML },
});

@Injectable({ providedIn: 'root' })
export class SharedMarkdownService {
  private injector = createEnvironmentInjector(MARKDOWN_PROVIDERS, inject(EnvironmentInjector));
  readonly instance = this.injector.get(MarkdownService);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.injector.destroy());
  }
}

export function provideAppMarkdown(): Provider[] {
  return [{ provide: MarkdownService, useFactory: () => inject(SharedMarkdownService).instance }];
}
