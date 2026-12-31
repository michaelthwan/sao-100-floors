// Run with Node 22. Relative JS literals include worker URLs and lazy imports.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loaders } from '../areas/registry.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = path => relative(root, path).split(sep).join('/');
const read = name => readFileSync(resolve(root, name), 'utf8');
const dirs = readdirSync(resolve(root, 'areas'), { withFileTypes:true });
const names = dirs.filter(e => e.isDirectory()).map(e => e.name);
assert.deepEqual(dirs.filter(e => e.isFile()).map(e => e.name), ['registry.js']);
assert.deepEqual(Object.keys(loaders).sort(), names.sort(), 'registry differs from area folders');
for (const name of names) {
  assert.match(loaders[name].toString(), new RegExp('import\\([\\x27"]\\./' + name + '/index\\.js[\\x27"]\\)'));
  const code = read('areas/' + name + '/index.js');
  const descriptor = code.match(/export\s+default\s+\{([^}]+)\}/)?.[1] ?? '';
  assert.ok(descriptor.includes("name:'" + name + "'"), name);
  assert.match(descriptor, /group:'(town|outer)'/);
  assert.match(descriptor, /space:'(town|world)'/);
  assert.match(descriptor, /priority:\d+/);
  assert.match(descriptor, /visible:/);
  assert.match(descriptor, /\bbuild\b/);
  assert.match(code, /function build\(kit\)/);
}
const graph = new Map();
const area = path => path.match(/^areas\/([^/]+)\//)?.[1];
for (const filename of readdirSync(root, { recursive:true })) {
  if (!/\.(?:m?js|html)$/.test(filename)) continue;
  const file = resolve(root, filename), name = local(file);
  const targets = new Set();
  graph.set(name, targets);
  const code = read(name).replace(/^\s*\/\/.*$/gm, '');
  const paths = Array.from(code.matchAll(/['"\x60]((?:\.\.?\/|[\w-])[^'"\x60\s]*?\.m?js(?:[?#][^'"\x60\s]*)?)['"\x60]/g), m => m[1]);
  for (const path of paths) {
    if (!path.startsWith('.') && !(name.endsWith('.html') && code.includes('src="' + path + '"'))) continue;
    assert.doesNotMatch(path, /[?#]/, name + ' has a second module URL ' + path);
    const expanded = path.includes('$'+'{name}') ? ['cave','water','props','plants'].map(k => path.replace('$'+'{name}', k)) : [path];
    for (const spec of expanded) {
      const target = resolve(dirname(file), spec), to = local(target);
      assert.ok(existsSync(target), name + ' missing ' + spec);
      if (area(to) && area(to) !== area(name)) {
        assert.ok(!area(name) && to.endsWith('/index.js'), name + ' crosses area boundary ' + to);
      }
      targets.add(to);
    }
  }
}
const visited = new Set(), active = new Set();
function visit(name) {
  if (visited.has(name)) return;
  assert.ok(!active.has(name), 'cycle ' + [...active, name].join(' -> '));
  active.add(name);
  for (const target of graph.get(name) ?? []) visit(target);
  active.delete(name);
  visited.add(name);
}
for (const name of graph.keys()) visit(name);
console.log(names.length, 'areas,', graph.size, 'files,', [...graph.values()].reduce((n,v) => n + v.size, 0), 'edges, structure OK');
