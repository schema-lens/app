import type { TranslationLocale } from 'icu-translate';

// mock for locale module, as Jest does not use the esbuild plugin
const locales: TranslationLocale[] = [
  { code: 'en_US', name: 'English', load: async () => ({}) },
];

export default locales;
