// Zoekt namen die in een bestand gebruikt worden maar nergens gedeclareerd of geïmporteerd zijn.
// Handig bij het verhuizen van code: zo'n fout geeft de build niet, maar wel een crash als die code draait.
// Gebruik: node tools/check-undeclared.mjs src/main.js [meer bestanden]
// Eenvoudige aanpak: een naam telt als gedeclareerd als hij ergens in het bestand gedeclareerd wordt.
import { readFileSync } from 'node:fs';
import { parseAst } from 'rolldown/parseAst';

const BROWSER = new Set(('window document navigator location localStorage sessionStorage indexedDB IDBKeyRange console setTimeout clearTimeout ' +
  'setInterval clearInterval requestAnimationFrame cancelAnimationFrame fetch URL URLSearchParams Blob File FileReader Intl Date Math JSON ' +
  'Number String Boolean Array Object Map Set WeakMap WeakSet CSS Promise Error TypeError RegExp Symbol Infinity NaN undefined isNaN parseInt parseFloat ' +
  'encodeURIComponent decodeURIComponent atob structuredClone crypto performance matchMedia getComputedStyle innerWidth innerHeight scrollX scrollY ' +
  'scrollTo addEventListener removeEventListener screen visualViewport alert confirm prompt open Image Audio MutationObserver ' +
  'IntersectionObserver ResizeObserver TextDecoder TextEncoder DecompressionStream Response Request Headers AbortController AbortSignal ' +
  'createImageBitmap OffscreenCanvas HTMLElement Node Event CustomEvent KeyboardEvent PointerEvent DOMParser caches self globalThis ' +
  'arguments Uint8Array Uint16Array Uint32Array Int32Array Float32Array DataView ArrayBuffer BigInt Reflect Proxy queueMicrotask ' +
  'devicePixelRatio history Path2D YT onYouTubeIframeAPIReady').split(/\s+/));

for (const file of process.argv.slice(2)) {
  const code = readFileSync(file, 'utf8');
  const ast = parseAst(code, { sourceType: 'module' });
  const declared = new Set(), used = new Map();
  const addPattern = p => {
    if (!p) return;
    if (p.type === 'Identifier') declared.add(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach(q => addPattern(q.type === 'RestElement' ? q.argument : q.value));
    else if (p.type === 'ArrayPattern') p.elements.forEach(addPattern);
    else if (p.type === 'RestElement') addPattern(p.argument);
    else if (p.type === 'AssignmentPattern') addPattern(p.left);
  };
  const walk = (n, parent, key) => {
    if (!n || typeof n.type !== 'string') return;
    switch (n.type) {
      case 'VariableDeclarator': addPattern(n.id); break;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression':
        if (n.id) declared.add(n.id.name); n.params.forEach(addPattern); break;
      case 'ClassDeclaration': case 'ClassExpression': if (n.id) declared.add(n.id.name); break;
      case 'CatchClause': addPattern(n.param); break;
      case 'ImportSpecifier': case 'ImportDefaultSpecifier': case 'ImportNamespaceSpecifier': declared.add(n.local.name); break;
      case 'Identifier': {
        const isProp = (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed)
          || ((parent?.type === 'Property' || parent?.type === 'MethodDefinition' || parent?.type === 'PropertyDefinition') && key === 'key' && !parent.computed)
          || parent?.type === 'LabeledStatement' || parent?.type === 'BreakStatement' || parent?.type === 'ContinueStatement'
          || parent?.type === 'ImportSpecifier' || parent?.type === 'ExportSpecifier' || parent?.type === 'MetaProperty' || parent?.type === 'ImportAttribute';
        if (!isProp) used.set(n.name, (used.get(n.name) || 0) + 1);
        break;
      }
    }
    for (const k in n) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach(c => walk(c, n, k));
      else if (v && typeof v === 'object') walk(v, n, k);
    }
  };
  walk(ast, null, null);
  const missing = [...used.keys()].filter(k => !declared.has(k) && !BROWSER.has(k)).sort();
  console.log(missing.length ? `${file}: NIET GEDECLAREERD: ${missing.join(', ')}` : `${file}: ok`);
  if (missing.length) process.exitCode = 1;
}
