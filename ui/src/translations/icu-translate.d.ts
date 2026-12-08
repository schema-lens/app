declare module 'icu-translate' {
  export type TranslationParams = Record<string, unknown> | unknown[];
  export type Translation = (params?: TranslationParams) => string;
  export type Translations = Record<string, Translation>;

  export interface TranslationLocale {
    code: string;
    name: string;
    load(): Promise<Translations>;
  }
}

declare module 'icu:locales' {
  import type { TranslationLocale } from 'icu-translate';

  const locales: TranslationLocale[];
  export default locales;
}

declare module 'icu:*' {
  import type { Translations } from 'icu-translate';

  const translations: Translations;
  export default translations;
}
