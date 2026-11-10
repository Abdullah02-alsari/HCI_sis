// Read-only copy inventory for the presentation-layer translation resources.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');
const strings = new Set();
const normalize = text => text.replace(/\s+/g, ' ').trim();
const add = text => {
  text = normalize(text);
  if (!text || !/[A-Za-z\u0600-\u06ff]/.test(text) || text.length > 6000) return;
  if (/^(https?:|\.{0,2}\/|#[\da-f]{3,8}$)/i.test(text)) return;
  if (/(?:^|\s)(?:bg-|text-|border-|hover:|flex-|grid-|rounded-|w-\[|h-\[)/.test(text)) return;
  if (/^[\w.-]+\.(?:json|csv|ics|tsx?|png|svg|pdf)$/.test(text)) return;
  strings.add(text);
};
const ignoredAttributes = new Set(['className', 'style', 'value', 'key', 'id', 'htmlFor', 'src', 'href', 'type', 'target', 'name', 'autoComplete']);
function walkSource(file) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  function walk(node) {
    let ancestor = node.parent;
    while (ancestor && !ts.isSourceFile(ancestor)) {
      if (ts.isImportDeclaration(ancestor) || ts.isTypeNode(ancestor)) return;
      if (ts.isJsxAttribute(ancestor) && ignoredAttributes.has(ancestor.name.getText(source))) return;
      ancestor = ancestor.parent;
    }
    if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      add(node.text.replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
    } else if (ts.isTemplateExpression(node)) {
      add(node.head.text + node.templateSpans.map((part, index) => `{${index}}${part.literal.text}`).join(''));
    }
    ts.forEachChild(node, walk);
  }
  walk(source);
}
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
}
for (const file of files(path.join(root, 'src'))) {
  if (file.includes('/i18n/') || file.includes('/preferences/')) continue;
  if (/\.(tsx|ts)$/.test(file) && !file.endsWith('.d.ts') && !file.includes('/services/transcriptService')) walkSource(file);
  if (file.endsWith('.json') && file.includes('/data/')) {
    const collect = value => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) {
          if (typeof item === 'string' && /^(courseName|title|majorName|college|description|notes|label|program)$/.test(key)) add(item);
          else if (item && typeof item === 'object') collect(item);
        }
      }
    };
    collect(JSON.parse(fs.readFileSync(file, 'utf8')));
  }
}
const output = [...strings].sort();
fs.writeFileSync(process.argv[2] || '/tmp/upm-ui-copy.json', JSON.stringify(output, null, 2));
console.log(`Inventoried ${output.length} UI and academic labels.`);
