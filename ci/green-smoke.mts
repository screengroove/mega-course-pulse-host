import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { runIsolated } = await import(pathToFileURL(resolve('src/pulse/isolated-test.ts')).href);
const candidate = JSON.parse(readFileSync(process.argv[2],'utf8'));
await runIsolated({'src/digest/owner.ts':"export function ownerOf(value: string | null): string { return value ?? '—'; }\n"},candidate,'green');
