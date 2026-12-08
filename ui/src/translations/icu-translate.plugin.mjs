import path from 'node:path';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import compileModule from '@messageformat/core/compile-module.js';
import MessageFormat from '@messageformat/core';
import { parse, YAMLError } from 'yaml';

const translationsDir = path.dirname(fileURLToPath(import.meta.url));
const localesFile = path.join(translationsDir, 'locales.yaml');
const messagesDir = path.join(translationsDir, 'messages');
const LOCALE_PATTERN = /^[a-z]{2}_[A-Z]{2}$/;

export const icuTranslatePlugin = {
  name: 'icu-translate',
  setup(build) {
    build.onResolve({ filter: /^icu:locales$/ }, () => ({ path: localesFile, pluginData: { kind: 'locales' } }));

    build.onResolve({ filter: /^icu:/ }, args => {
      const locale = args.path.slice('icu:'.length);
      const filePath = path.join(messagesDir, `${locale}.yaml`);

      return LOCALE_PATTERN.test(locale) && existsSync(filePath)
        ? { path: filePath, pluginData: { kind: 'translations', locale } }
        : {
          errors: [
            { text: `Unknown translation locale "${locale}" (expected ${path.join(messagesDir, 'xx_XX.yaml')})` }
          ],
        };
    });

    build.onLoad({ filter: /\.yaml$/ }, async args => {
      const { kind, locale } = args.pluginData ?? {};
      if (!kind) {
        return undefined;
      }

      const source = await readFile(args.path, 'utf8');

      try {
        const contents = kind === 'locales'
          ? compileLocales(parse(source))
          : compileModule(new MessageFormat(locale.replace('_', '-')), flattenKeys(parse(source)));

        return { contents, loader: 'js', resolveDir: translationsDir };
      } catch (error) {
        return { errors: [toBuildMessage(error, args.path, source)], watchFiles: [args.path] };
      }
    });
  },
};

const compileLocales = locales => {
  if (!Array.isArray(locales) || locales.length === 0) {
    throw new Error('Expected a non-empty list of locales with code and name');
  }

  const codes = new Set();

  const entries = locales.map((locale, index) => {
    const { code, name } = locale ?? {};

    if (typeof code !== 'string' || !LOCALE_PATTERN.test(code)) {
      throw new Error(`Locale #${index + 1}: code must be in the format xx_XX`);
    }
    if (typeof name !== 'string' || name.trim() === '') {
      throw new Error(`Locale ${code}: name must be a non-empty string`);
    }
    if (codes.has(code)) {
      throw new Error(`Locale ${code}: listed more than once`);
    }
    if (!existsSync(path.join(messagesDir, `${code}.yaml`))) {
      throw new Error(`Locale ${code}: missing translation file messages/${code}.yaml`);
    }

    codes.add(code);

    return `  { code: ${JSON.stringify(code)}, name: ${JSON.stringify(name)}, `
      + `load: () => import(${JSON.stringify(`icu:${code}`)}).then(m => m.default) },`;
  });

  return `export default [\n${entries.join('\n')}\n];\n`;
};

const flattenKeys = (translations, prefix = '') => {
  if (translations === null || typeof translations !== 'object' || Array.isArray(translations)) {
    throw new Error(`Expected a mapping of translation keys${prefix ? ` at "${prefix}"` : ''}`);
  }

  const flattened = {};

  for (const [key, value] of Object.entries(translations)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'string') {
      flattened[fullKey] = value;
    } else {
      Object.assign(flattened, flattenKeys(value, fullKey));
    }
  }

  return flattened;
};

const toBuildMessage = (error, file, source) => {
  if (error instanceof YAMLError && error.linePos) {
    const [{ line, col }] = error.linePos;
    return {
      text: error.message.split('\n')[0],
      location: { file, line, column: col - 1, lineText: source.split('\n')[line - 1] },
    };
  }

  return { text: error instanceof Error ? error.message : String(error), location: { file } };
};

export default icuTranslatePlugin;
