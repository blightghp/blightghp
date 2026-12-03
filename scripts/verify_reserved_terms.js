// Recusa termos reservados em arquivos versionados, em nomes de arquivo e,
// com --range, em mensagens e linhas adicionadas de commits.
//
// A lista de termos nunca é versionada. Ela vem de PROMETHEUS_RESERVED_TERMS
// ou de ~/.config/prometheus/reserved-terms.txt. Sem lista, o comando avisa e
// sai com 0, para que o CI público não precise conhecer os termos.
//
// Formato da lista (uma entrada por linha, `#` comenta):
//   palavra        palavra inteira, sem diferença de caixa
//   ~trecho        trecho em qualquer posição, sem diferença de caixa
//   /regex/        expressão regular, sempre sem diferença de caixa
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

export function parseTerms(source) {
  const terms = [];
  for (const [index, raw] of source.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    let pattern;
    if (line.startsWith("/") && line.endsWith("/") && line.length > 2) {
      pattern = line.slice(1, -1);
    } else if (line.startsWith("~")) {
      pattern = escapeRegExp(line.slice(1));
    } else {
      pattern = `(?<![\\p{L}\\p{N}_])${escapeRegExp(line)}(?![\\p{L}\\p{N}_])`;
    }
    try {
      terms.push({ id: `T${String(index + 1).padStart(3, "0")}`, regex: new RegExp(pattern, "iu") });
    } catch (error) {
      throw new Error(`reserved-terms line ${index + 1} is not a valid pattern: ${error.message}`);
    }
  }
  return terms;
}

// Relatórios citam a linha da lista (T###), nunca o termo, para que o próprio
// log de CI ou de terminal não republique o que se quer proteger.
export function scanText(text, terms) {
  const hits = [];
  const lines = text.split(/\r?\n/u);
  for (const [lineIndex, line] of lines.entries()) {
    for (const term of terms) {
      if (term.regex.test(line)) hits.push({ line: lineIndex + 1, term: term.id });
    }
  }
  return hits;
}

function isBinary(buffer) {
  return buffer.subarray(0, 8000).includes(0);
}

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

function locateTerms() {
  const candidates = [
    process.env.PROMETHEUS_RESERVED_TERMS,
    path.join(os.homedir(), ".config", "prometheus", "reserved-terms.txt"),
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate));
}

export function verifyReservedTerms({ terms, range }) {
  const findings = [];
  const files = git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
    .split("\0")
    .filter(Boolean);
  for (const file of files) {
    for (const hit of scanText(file, terms)) findings.push(`${file} (path) ${hit.term}`);
    const absolute = path.join(root, file);
    if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) continue;
    const buffer = fs.readFileSync(absolute);
    if (isBinary(buffer)) continue;
    for (const hit of scanText(buffer.toString("utf8"), terms)) {
      findings.push(`${file}:${hit.line} ${hit.term}`);
    }
  }
  if (range) {
    for (const hit of scanText(git(["log", "--format=%H%n%B", range]), terms)) {
      findings.push(`commit messages in ${range}:${hit.line} ${hit.term}`);
    }
    const added = git(["diff", "--unified=0", "--no-color", range])
      .split(/\r?\n/u)
      .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
      .join("\n");
    for (const hit of scanText(added, terms)) findings.push(`added lines in ${range}:${hit.line} ${hit.term}`);
  }
  return findings;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const rangeIndex = process.argv.indexOf("--range");
  const range = rangeIndex > 0 ? process.argv[rangeIndex + 1] : undefined;
  const termsFile = locateTerms();
  if (!termsFile) {
    console.log("reserved terms: no local list found; scan skipped");
  } else {
    const terms = parseTerms(fs.readFileSync(termsFile, "utf8"));
    const findings = verifyReservedTerms({ terms, range });
    if (findings.length > 0) {
      console.error(`reserved terms found (${findings.length}):\n${findings.join("\n")}`);
      process.exit(1);
    }
    console.log(`reserved terms verified: ${terms.length} terms${range ? `, range ${range}` : ""}`);
  }
}
