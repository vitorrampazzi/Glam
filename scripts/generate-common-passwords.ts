/**
 * Gera server/domain/common-passwords.ts a partir de uma lista pública de senhas.
 *
 * Fonte usada: "100k-most-used-passwords-NCSC.txt" do SecLists (licença MIT),
 * https://github.com/danielmiessler/SecLists/tree/master/Passwords/Common-Credentials
 *
 * Uso: npx tsx scripts/generate-common-passwords.ts <caminho-da-lista> [quantidade]
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { passwordProblem } from '../src/lib/validation.js';

const [, , source, amountArg] = process.argv;
if (!source) {
  console.error('Uso: npx tsx scripts/generate-common-passwords.ts <caminho-da-lista> [quantidade]');
  process.exit(1);
}
const amount = Number(amountArg ?? 5000);

const seen = new Set<string>();
const selected: string[] = [];
for (const line of readFileSync(source, 'utf8').split(/\r?\n/)) {
  // Só as que a regra de senha aceitaria: as outras já são barradas por passwordProblem.
  if (!line || !/^[\x20-\x7e]+$/.test(line) || passwordProblem(line) !== null) continue;
  const lower = line.toLowerCase();
  if (seen.has(lower)) continue;
  seen.add(lower);
  selected.push(lower);
  if (selected.length === amount) break;
}

const hashes = selected.map((p) => createHash('sha256').update(p, 'utf8').digest('hex').slice(0, 16)).sort();
const lines: string[] = [];
for (let i = 0; i < hashes.length; i += 8) lines.push(hashes.slice(i, i + 8).join(' '));

const output = `import { createHash } from 'node:crypto';

/*
 * Arquivo gerado por scripts/generate-common-passwords.ts. Não editar à mão.
 *
 * As ${hashes.length} senhas mais usadas da lista "100k-most-used-passwords-NCSC"
 * (SecLists, licença MIT) que passariam na regra de passwordProblem, em minúsculas.
 * Guardamos só os 16 primeiros caracteres hexadecimais do SHA-256 de cada uma,
 * para o repositório não exibir a lista em texto.
 */
const HASHES = \`
${lines.join('\n')}
\`;

export const COMMON_PASSWORD_MESSAGE = 'Essa senha é muito comum. Escolha outra.';

let index: Set<string> | null = null;

/** Senha que aparece na lista de senhas mais usadas (sem diferenciar maiúsculas). */
export function isCommonPassword(password: string): boolean {
  index ??= new Set(HASHES.split(/\\s+/).filter(Boolean));
  const digest = createHash('sha256').update(password.toLowerCase(), 'utf8').digest('hex').slice(0, 16);
  return index.has(digest);
}
`;
writeFileSync(new URL('../server/domain/common-passwords.ts', import.meta.url), output);
console.log(`server/domain/common-passwords.ts gerado com ${hashes.length} senhas.`);
