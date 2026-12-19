/**
 * Gera server/domain/common-passwords.ts a partir de uma lista pública de senhas.
 *
 * Fonte usada: "100k-most-used-passwords-NCSC.txt" do SecLists (licença MIT),
 * https://github.com/danielmiessler/SecLists/tree/master/Passwords/Common-Credentials
 *
 * Uso: npx tsx scripts/generate-common-passwords.ts <caminho-da-lista> [quantidade]
 */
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

// A lista vai em base64 só para o repositório não exibir as senhas em texto.
const encoded = Buffer.from(selected.join('\n'), 'utf8').toString('base64');
const lines: string[] = [];
for (let i = 0; i < encoded.length; i += 76) lines.push(encoded.slice(i, i + 76));

const output = `/*
 * Arquivo gerado por scripts/generate-common-passwords.ts. Não editar à mão.
 *
 * As ${selected.length} senhas mais usadas da lista "100k-most-used-passwords-NCSC"
 * (SecLists, licença MIT) que passariam na regra de passwordProblem, em minúsculas,
 * uma por linha. A lista fica em base64 só para o repositório não exibir as senhas
 * em texto. A conferência compara o texto: a senha de quem se cadastra não passa por
 * nenhum hash rápido (o único hash de senha do sistema é o Argon2id).
 */
const LISTA = \`
${lines.join('\n')}
\`;

export const COMMON_PASSWORD_MESSAGE = 'Essa senha é muito comum. Escolha outra.';

let index: Set<string> | null = null;

/** Senha que aparece na lista de senhas mais usadas (sem diferenciar maiúsculas). */
export function isCommonPassword(password: string): boolean {
  index ??= new Set(Buffer.from(LISTA.replace(/\\s+/g, ''), 'base64').toString('utf8').split('\\n').filter(Boolean));
  return index.has(password.toLowerCase());
}
`;
writeFileSync(new URL('../server/domain/common-passwords.ts', import.meta.url), output);
console.log(`server/domain/common-passwords.ts gerado com ${selected.length} senhas.`);
