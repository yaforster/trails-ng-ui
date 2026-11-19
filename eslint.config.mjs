import tseslint from 'typescript-eslint';
import angular from '@angular-eslint/eslint-plugin';

export default [
  { ignores: ['dist/**', 'node_modules/**', '.angular/**', 'src/app/generated/**'] },
  {
    files: ['src/**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    plugins: { '@typescript-eslint': tseslint.plugin, '@angular-eslint': angular },
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
];
