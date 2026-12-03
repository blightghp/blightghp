import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Evidência versionada cita caminhos da época em que foi registrada e não é
// editada à mão. Quando um arquivo muda de lugar, `legacy/RELOCATIONS.json`
// declara o prefixo antigo e o novo; verificadores resolvem por aqui.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export function loadRelocations(file = path.join(root, "legacy", "RELOCATIONS.json")) {
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.prefixes)) {
    throw new Error("legacy/RELOCATIONS.json: schema inválido");
  }
  for (const { from, to } of manifest.prefixes) {
    if (typeof from !== "string" || typeof to !== "string" || !from || !to) {
      throw new Error("legacy/RELOCATIONS.json: prefixo inválido");
    }
    if (from.endsWith("/") !== to.endsWith("/")) {
      throw new Error(`legacy/RELOCATIONS.json: ${from} e ${to} precisam ser ambos diretório ou ambos arquivo`);
    }
  }
  // O prefixo mais longo vence, para que entradas específicas prevaleçam.
  return [...manifest.prefixes].sort((left, right) => right.from.length - left.from.length);
}

export function relocate(repositoryPath, prefixes = loadRelocations()) {
  const normalized = repositoryPath.replaceAll("\\", "/");
  for (const { from, to } of prefixes) {
    if (from.endsWith("/") ? normalized.startsWith(from) : normalized === from) {
      return to + normalized.slice(from.length);
    }
  }
  return normalized;
}
