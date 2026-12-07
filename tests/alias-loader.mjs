import { register } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const rootDir = path.resolve(process.cwd(), 'src');

const loaderCode = `
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const srcDir = ${JSON.stringify(rootDir)};

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const rel = specifier.slice(2);
    const resolvedPath = rel.endsWith('.js') ? path.join(srcDir, rel) : path.join(srcDir, rel + '.js');
    return nextResolve(pathToFileURL(resolvedPath).href, context);
  }
  return nextResolve(specifier, context);
}
`;

register('data:text/javascript,' + encodeURIComponent(loaderCode), pathToFileURL('./'));
