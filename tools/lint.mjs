// Lints all the game's JavaScript with ESLint's recommended rules, and a few more (listed below).
//
//   npm run lint
//
// The source files share one scope once they are built, so a name defined in one file and used in another is fine.
// Linting each file on its own would flag every one of those as undefined, so this lints the joined script instead
// (with the test hooks and the bench in, so nothing looks unused) and reports each problem at its line in the source file.

import { ESLint } from 'eslint';
import js from '@eslint/js';
import globals from 'globals';
import { bundle, where } from './bundle.mjs';

const { js: code, map } = bundle({ test: true, bench: true });
const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    js.configs.recommended,
    {
      languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: globals.browser },
      rules: {
        'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
        'no-empty': ['error', { allowEmptyCatch: true }], // storage and audio can fail in private windows; that is fine
        eqeqeq: ['error', 'always'],
        'no-var': 'error',
        'prefer-const': 'error',
        // mistakes these would catch: code built from strings, a callback that forgets to return, ${} in a plain string
        'no-eval': 'error',
        'no-implied-eval': 'error',
        'no-new-func': 'error',
        'array-callback-return': 'error',
        'no-template-curly-in-string': 'error',
        'no-self-compare': 'error',
        'no-throw-literal': 'error',
        // and the plain style the code is already written in
        'object-shorthand': 'error',
        'prefer-arrow-callback': 'error',
        'dot-notation': 'error',
        'no-else-return': 'error',
        'no-lonely-if': 'error',
        'no-unneeded-ternary': 'error',
        'no-useless-concat': 'error',
        'no-useless-rename': 'error',
        'no-useless-return': 'error',
        'no-lone-blocks': 'error',
        yoda: 'error',
      },
    },
  ],
});

const [result] = await eslint.lintText(code, { filePath: 'rewire.js' });
for (const m of result.messages) console.log(`${where(map, m.line)}  ${m.message}  (${m.ruleId})`);
console.log(result.messages.length ? `\n${result.messages.length} problems` : `No problems in ${map.length} files.`);
process.exit(result.errorCount ? 1 : 0);
