import { Injectable } from '@angular/core';
import { catchError, defer, Observable, shareReplay, throwError } from 'rxjs';
import { Translations } from './translate.types';
import { DescribedLocale } from '../models/described-locale.model';
import locales from 'icu:locales';

@Injectable({ providedIn: 'root' })
export class TranslateLoaderService {

  private _translationCache: Record<string, Observable<Translations>> = {};

  getAvailableLocales(): DescribedLocale[] {
    return locales.map(({ name, code }) => ({ name, code }));
  }

  loadTranslations(locale: string): Observable<Translations> {
    return defer(() => {
      if (locale in this._translationCache) {
        return this._translationCache[locale];
      }

      const translations$ = this.loadLocale(locale).pipe(
        catchError(err => {
          delete this._translationCache[locale];
          return throwError(() => err);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

      this._translationCache[locale] = translations$;
      return translations$;
    });
  }

  private loadLocale(locale: string): Observable<Translations> {
    const translationLocale = locales.find(l => l.code === locale);

    if (!translationLocale) {
      throw new Error('Unsupported locale');
    }

    return defer(() => translationLocale.load());
  }

}
