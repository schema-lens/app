import { computed, inject, Injectable, signal, Signal } from '@angular/core';
import { Translation, TranslationParams, Translations } from './translate.types';
import { TranslateLoaderService } from './translate-loader.service';
import { defer, map, Observable, of, tap } from 'rxjs';
import { DescribedLocale } from '../models/described-locale.model';
import { KeyValueStoreService } from '../persistence/key-value-store.service';
import { RoleService } from '../auth/role.service';

const DEFAULT_LOCALE = 'en_US';
const LOCALE_KEY = 'locale';
const SHOW_KEYS_KEY = 'translation-show-keys';

@Injectable({ providedIn: 'root' })
export class TranslateService {

  private translateLoader = inject(TranslateLoaderService);
  private keyValueStoreService = inject(KeyValueStoreService);
  private roleService = inject(RoleService);

  readonly _availableLocales = signal<DescribedLocale[]>(this.translateLoader.getAvailableLocales());
  private _translations = signal<Translations>({});
  private _locale = signal<string>('');
  private _showKeys = signal<boolean>(this.keyValueStoreService.getStringOrDefault(SHOW_KEYS_KEY, 'false') === 'true');

  readonly availableLocales = this._availableLocales.asReadonly();
  readonly locale = this._locale.asReadonly();
  readonly showKeysRequested = this._showKeys.asReadonly();
  readonly showKeys = computed(() => this._showKeys() && this.roleService.hasAdminRole());

  trySetLocaleFromStorageOrDefault(): Observable<unknown> {
    return defer(() => {
      const locale = this.getLocaleFromStore() ?? DEFAULT_LOCALE;
      return this.setLocale(locale);
    });
  }

  translate(key: string, params?: TranslationParams): Signal<string> {
    return computed(() => {
      if (this.showKeys()) {
        return key;
      }

      const translation: Translation | undefined = this._translations()[key];
      return translation ? translation(params) : key;
    });
  }

  setLocale(locale: string): Observable<boolean> {
    return defer(() => {
      if (this.locale() === locale) {
        return of(true);
      }

      if (!this.isLocaleAvailable(locale)) {
        return of(false);
      }
      
      return this.translateLoader.loadTranslations(locale).pipe(
        tap(translations => {
          this._translations.set(translations);
          this._locale.set(locale);
          this.keyValueStoreService.setString(LOCALE_KEY, locale);
        }),
        map(() => true),
      );
    });
  }

  setShowKeys(showKeys: boolean): void {
    this._showKeys.set(showKeys);

    if (showKeys) {
      this.keyValueStoreService.setString(SHOW_KEYS_KEY, 'true');
    } else {
      this.keyValueStoreService.removeString(SHOW_KEYS_KEY);
    }
  }

  private getLocaleFromStore(): string | null {
    if (!this.keyValueStoreService.hasString(LOCALE_KEY)) {
      return null;
    }

    const locale = this.keyValueStoreService.getStringOrDefault(LOCALE_KEY, DEFAULT_LOCALE);

    if (this.isLocaleAvailable(locale)) {
      return locale;
    }

    this.keyValueStoreService.removeString(LOCALE_KEY);
    return null;
  }

  private isLocaleAvailable(locale: string): boolean {
    return this.availableLocales().findIndex(l => l.code === locale) !== -1;
  }

}
