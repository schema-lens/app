/* eslint-disable */
export default {
  displayName: 'schema-lens',
  preset: './jest.preset.js',
  setupFilesAfterEnv: ['<rootDir>/src/test-setup.ts'],
  coverageDirectory: './coverage/schema-lens',
  moduleNameMapper: {
    '^icu:locales$': '<rootDir>/src/translations/icu-locales.mock.ts',
    '/LICENSE$': '<rootDir>/src/app/help/services/license-text.mock.ts',
  },
  transform: {
    '^.+\\.(ts|mjs|js|html)$': [
      'jest-preset-angular',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
        stringifyContentPathRegex: '\\.(html|svg)$',
      },
    ],
  },
  // diagram-js (with its dependencies) and marked are published as ES modules only
  transformIgnorePatterns: ['node_modules/(?!(diagram-js|didi|domify|marked|min-dash|min-dom|path-intersection|tiny-svg)/|.*\\.mjs$)'],
  snapshotSerializers: [
    'jest-preset-angular/build/serializers/no-ng-attributes',
    'jest-preset-angular/build/serializers/ng-snapshot',
    'jest-preset-angular/build/serializers/html-comment',
  ],
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.[jt]s?(x)',
    '<rootDir>/src/**/*(*.)@(spec|test).[jt]s?(x)',
  ],
};
