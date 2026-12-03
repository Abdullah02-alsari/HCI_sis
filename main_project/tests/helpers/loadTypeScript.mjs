import { readFile } from 'node:fs/promises';
import ts from 'typescript';

/**
 * Loads a TypeScript module for node:test by transpiling it in memory.
 * Relative imports of other .ts modules are transpiled and inlined the same way,
 * so a module may depend on small helpers (e.g. utils/prerequisiteExpression.ts).
 * Type-only imports disappear in transpilation; Vite-only features (import.meta.glob) are not supported.
 */
const cache = new Map();

async function toDataUrl(fileUrl) {
  const key = fileUrl.href;
  if (cache.has(key)) return cache.get(key);
  const pending = (async () => {
    const source = await readFile(fileUrl, 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext, verbatimModuleSyntax: false },
    });
    const specifiers = [...outputText.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)].map(match => match[1]);
    let code = outputText;
    for (const specifier of new Set(specifiers)) {
      const target = new URL(specifier.endsWith('.ts') ? specifier : `${specifier}.ts`, fileUrl);
      const dataUrl = await toDataUrl(target);
      code = code.split(`'${specifier}'`).join(`'${dataUrl}'`).split(`"${specifier}"`).join(`"${dataUrl}"`);
    }
    return `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  })();
  cache.set(key, pending);
  return pending;
}

export async function loadTypeScriptFrom(path, baseUrl) {
  return import(await toDataUrl(new URL(path, baseUrl)));
}
