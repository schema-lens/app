import { InjectionToken, Signal } from '@angular/core';

export type { Translation, TranslationParams, Translations } from 'icu-translate';

export interface TranslationContextProvider {
  getContext(): Signal<Record<string, unknown>>;
}

export const TRANSLATION_CONTEXT = new InjectionToken<TranslationContextProvider[]>('TRANSLATION_CONTEXT');
