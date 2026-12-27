import globals from 'globals'
import vue from 'eslint-plugin-vue'
import js from '@eslint/js'
import ts from 'typescript-eslint'
export default ts.config(
  { ignores: ['.work/**', 'dist/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: { globals: globals.browser, parserOptions: { parser: ts.parser } },
  },
  { rules: { 'vue/multi-word-component-names': 'off' } },
)
