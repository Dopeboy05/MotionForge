/**
 * Generates api-manifest.json from source files.
 *
 * Parses JSDoc comments and TypeScript exports to produce a machine-readable
 * API manifest that AI agents can use to understand the library.
 *
 * Run: node --loader ts-node/esm scripts/generate-manifest.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';

interface MethodEntry {
  name: string;
  description: string;
  parameters?: string;
  returnType?: string;
  example?: string;
  file: string;
}

interface ManifestEntry {
  className: string;
  description: string;
  file: string;
  methods: MethodEntry[];
}

const ROOT = resolve(import.meta.dirname || '.', '..');
const SRC = resolve(ROOT, 'src');

const FILES = [
  'FrameBuffer.ts',
  'Composition.ts',
  'Renderer.ts',
  'AssetManager.ts',
  'animation.ts',
  'ai/index.ts',
  'types.ts',
];

function extractJSDoc(content: string): ManifestEntry[] {
  const entries: ManifestEntry[] = [];
  const lines = content.split('\n');

  let currentClass = '';
  let classDesc = '';
  const methods: MethodEntry[] = [];
  let inJSDoc = false;
  let jsdocLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('/**')) {
      inJSDoc = true;
      jsdocLines = [];
      continue;
    }

    if (inJSDoc) {
      if (line.includes('*/')) {
        inJSDoc = false;
        continue;
      }
      jsdocLines.push(line.replace(/^\*\s?/, '').trim());
      continue;
    }

    // Class declaration
    const classMatch = line.match(/^export\s+class\s+(\w+)/);
    if (classMatch) {
      if (currentClass && methods.length > 0) {
        entries.push({ className: currentClass, description: classDesc, file: '', methods: [...methods] });
      }
      currentClass = classMatch[1];
      classDesc = jsdocLines.length > 0 ? jsdocLines[0] : '';
      methods.length = 0;
      jsdocLines = [];
      continue;
    }

    // Method/function declaration
    const methodMatch = line.match(/^(?:async\s+)?(?:(\w+)|export\s+(?:async\s+)?function\s+(\w+))\s*[\(<]/);
    if (methodMatch && jsdocLines.length > 0) {
      const name = methodMatch[1] || methodMatch[2];
      if (name && !name.startsWith('_')) {
        const desc = jsdocLines.find(l => !l.startsWith('@')) || '';
        const exampleLine = jsdocLines.findIndex(l => l.startsWith('@example'));
        let example = '';
        if (exampleLine >= 0) {
          example = jsdocLines.slice(exampleLine + 1).filter(l => !l.startsWith('@')).join('\n');
        }
        const paramLine = jsdocLines.find(l => l.startsWith('@param'));
        const returnLine = jsdocLines.find(l => l.startsWith('@returns'));

        methods.push({
          name,
          description: desc,
          parameters: paramLine?.replace('@param ', '') || undefined,
          returnType: returnLine?.replace('@returns ', '') || undefined,
          example: example || undefined,
          file: '',
        });
      }
      jsdocLines = [];
      continue;
    }

    // Exported function
    const funcMatch = line.match(/^export\s+(?:async\s+)?function\s+(\w+)/);
    if (funcMatch && jsdocLines.length > 0) {
      const name = funcMatch[1];
      if (!name.startsWith('_')) {
        const desc = jsdocLines.find(l => !l.startsWith('@')) || '';
        methods.push({ name, description: desc, file: '' });
      }
      jsdocLines = [];
    }

    if (!line.startsWith('*')) jsdocLines = [];
  }

  if (currentClass && methods.length > 0) {
    entries.push({ className: currentClass, description: classDesc, file: '', methods });
  }

  // Standalone functions (not in a class)
  if (!currentClass && methods.length > 0) {
    entries.push({ className: '(module)', description: '', file: '', methods });
  }

  return entries;
}

function main(): void {
  const manifest: { version: string; generated: string; modules: ManifestEntry[] } = {
    version: '0.1.0',
    generated: new Date().toISOString(),
    modules: [],
  };

  for (const file of FILES) {
    const path = resolve(SRC, file);
    try {
      const content = readFileSync(path, 'utf-8');
      const entries = extractJSDoc(content);
      for (const entry of entries) {
        entry.file = `src/${file}`;
        for (const m of entry.methods) m.file = `src/${file}`;
        manifest.modules.push(entry);
      }
    } catch (e) {
      console.warn(`Skipping ${file}: ${(e as Error).message}`);
    }
  }

  const outputPath = resolve(ROOT, 'api-manifest.json');
  writeFileSync(outputPath, JSON.stringify(manifest, null, 2));
  console.log(`Generated api-manifest.json with ${manifest.modules.length} modules`);
}

main();
