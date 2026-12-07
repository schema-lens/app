import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { MarkdownComponent, MarkdownService } from 'ngx-markdown';
import { SharedMarkdownService } from '../../../core/markdown/markdown.config';
import { MarkdownViewComponent } from './markdown-view.component';

describe('MarkdownViewComponent', () => {
  ngMocks.faster();

  beforeAll(() => MockBuilder(MarkdownViewComponent)
    .keep(MarkdownComponent)
    .keep(MarkdownService)
    .keep(SharedMarkdownService));

  const render = async ({ text, inline = false }: { text: string; inline?: boolean }): Promise<HTMLElement> => {
    const fixture = MockRender(MarkdownViewComponent, { text, inline });
    await fixture.whenStable();
    return fixture.point.nativeElement as HTMLElement;
  };

  it('should render markdown with keyboard keys', async () => {
    const element = await render({
      text: '## Title\n\nPress [[Ctrl]] + *wheel*, then **save**.\n\n- `one`\n- two',
    });

    expect(element.querySelector('h2')?.textContent).toEqual('Title');
    expect(element.querySelector('p')?.textContent).toEqual('Press Ctrl + wheel, then save.');
    expect(element.querySelector('p kbd')?.textContent).toEqual('Ctrl');
    expect(element.querySelector('p em')?.textContent).toEqual('wheel');
    expect(element.querySelector('p strong')?.textContent).toEqual('save');
    expect(element.querySelectorAll('ul > li')).toHaveLength(2);
    expect(element.querySelector('li code')?.textContent).toEqual('one');
  });

  it('should keep single line breaks', async () => {
    const element = await render({ text: 'first\nsecond' });
    expect(element.querySelector('p br')).not.toBeNull();
  });

  it('should render only inline content in inline mode', async () => {
    const element = await render({ text: '**a** [[Esc]]', inline: true });

    expect(element.querySelector('p, ul, h2')).toBeNull();
    expect(element.querySelector('strong')?.textContent).toEqual('a');
    expect(element.querySelector('kbd')?.textContent).toEqual('Esc');
  });

  it('should render raw HTML as text', async () => {
    const element = await render({ text: 'a <img src=x onerror="alert(1)"> <b>b</b>' });

    expect(element.querySelector('img, b')).toBeNull();
    expect(element.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(element.textContent).toContain('<b>b</b>');
  });

  it('should share a single markdown service, so extensions are registered only once', () => {
    MockRender(`
      <app-markdown-view text="first" />
      <app-markdown-view text="second" />
    `);

    const [first, second] = ngMocks.findAll(MarkdownViewComponent);
    expect(first.injector.get(MarkdownService)).toBe(second.injector.get(MarkdownService));
  });
});
