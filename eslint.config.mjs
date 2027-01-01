import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import js from '@eslint/js';
import globals from 'globals';

// Los archivos de src/ terminan en un solo script (tools/build.py), así que se ven entre ellos.
// Aquí se juntan sus declaraciones para que ESLint avise de cualquier nombre que no exista.
const compartidos = {
  SITE: 'readonly',
  SND_FILES: 'readonly',
  Chess: 'readonly',
  firebase: 'readonly',
};
for (const carpeta of fs.readdirSync('src', { withFileTypes: true })) {
  if (!carpeta.isDirectory() || carpeta.name === 'estilos') continue;
  for (const archivo of fs.readdirSync(path.join('src', carpeta.name))) {
    const codigo = fs.readFileSync(path.join('src', carpeta.name, archivo), 'utf8');
    for (const nodo of parse(codigo, { ecmaVersion: 2022 }).body) {
      if (nodo.id) compartidos[nodo.id.name] = 'writable';
      for (const d of nodo.declarations || []) compartidos[d.id.name] = 'writable';
    }
  }
}

export default [
  { ignores: ['docs/', 'dist/', 'assets/', 'engine/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...compartidos } },
    rules: {
      'no-unused-vars': ['error', { vars: 'local', args: 'after-used', caughtErrors: 'none' }],
      'no-redeclare': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  { files: ['src/sw.js'], languageOptions: { globals: globals.serviceworker } },
  {
    files: ['src/escuela/lecciones.js', 'tools/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  // se ejecuta dentro de la página desde las pruebas
  {
    files: ['tests/espacios.js'],
    languageOptions: { globals: globals.browser },
    rules: { 'no-unused-expressions': 'off' },
  },
];
