import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const SRC = 'src';
const GENERATED = join(SRC, 'api/generated');

const enums = [];
for (const service of readdirSync(GENERATED)) {
  const text = readFileSync(join(GENERATED, service, 'types.gen.ts'), 'utf8');
  for (const match of text.matchAll(/export const (\w+) = \{([^}]*)\} as const;/g)) {
    const values = [...match[2].matchAll(/:\s*'([^']*)'/g)].map((value) => value[1]);
    if (values.length > 1) enums.push({ name: `${service}.${match[1]}`, values: new Set(values) });
  }
}

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return path === GENERATED || name === 'test-utils' ? [] : filesIn(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const problems = [];
for (const file of filesIn(SRC)) {
  const text = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const visit = (node) => {
    const typeArgument =
      node.parent !== undefined &&
      ts.isTypeReferenceNode(node.parent) &&
      node.parent.typeArguments?.includes(node);
    if (ts.isUnionTypeNode(node) && !typeArgument) {
      const literals = node.types
        .filter((type) => ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal))
        .map((type) => type.literal.text);
      const copied = literals.length > 1 && enums.find((e) => literals.every((value) => e.values.has(value)));
      if (copied) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
        problems.push(
          `${relative(SRC, file)}:${line + 1} spells out values of ${copied.name}; use the generated type`,
        );
      }
    }
    if (ts.isArrayLiteralExpression(node) && node.elements.length > 1) {
      const strings = node.elements.every((element) => ts.isStringLiteralLike(element))
        ? node.elements.map((element) => element.text)
        : [];
      const distinct = new Set(strings);
      const copied =
        strings.length > 1 &&
        enums.find((e) => distinct.size === e.values.size && strings.every((value) => e.values.has(value)));
      if (copied) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
        problems.push(
          `${relative(SRC, file)}:${line + 1} lists values of ${copied.name}; use Object.values(${copied.name.split('.')[1]})`,
        );
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

if (problems.length > 0) {
  console.error('check-contract-copies: hand-typed copies of api enum values');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log('check-contract-copies: clean');
