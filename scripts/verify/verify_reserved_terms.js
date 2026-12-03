// Recusa termos reservados em arquivos versionados e em seus caminhos e, com
// --range, em cada commit do intervalo: mensagem, caminhos e todo blob que o
// commit adiciona ou altera — inclusive o que um commit posterior removeu.
//
// A lista de termos nunca é versionada. Ela vem do arquivo apontado por
// PROMETHEUS_RESERVED_TERMS ou de ~/.config/prometheus/reserved-terms.txt.
// Sem lista, o comando avisa e sai com 0, para que o CI público não precise
// conhecer os termos; com --require-list, a ausência da lista reprova.
//
// Formato da lista (uma entrada por linha, `#` comenta):
//   palavra        termo isolado, sem diferença de caixa
//   ~trecho        trecho em qualquer posição, sem diferença de caixa
//   /regex/        expressão regular, sempre sem diferença de caixa
//
// Relatórios citam a linha da lista (T###), nunca o termo, para que o próprio
// log de CI ou de terminal não republique o que se quer proteger.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const WORD = /[\p{L}\p{N}_]/u;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

export function parseTerms(source) {
  const terms = [];
  for (const [index, raw] of source.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const id = `T${String(index + 1).padStart(3, "0")}`;
    let pattern;
    if (/^\/.+\/[A-Za-z]+$/u.test(line)) {
      throw new Error(`reserved-terms line ${index + 1}: regex flags are not supported (patterns are always case-insensitive)`);
    } else if (line.length > 2 && line.startsWith("/") && line.endsWith("/")) {
      pattern = line.slice(1, -1);
    } else if (line.startsWith("~")) {
      pattern = escapeRegExp(line.slice(1));
    } else {
      // Fronteira só onde a própria entrada começa ou termina em caractere de
      // palavra: `/caminho` ou `nome-` continuam detectáveis dentro de paths.
      const before = WORD.test(line.at(0)) ? "(?<![\\p{L}\\p{N}_])" : "";
      const after = WORD.test(line.at(-1)) ? "(?![\\p{L}\\p{N}_])" : "";
      pattern = `${before}${escapeRegExp(line)}${after}`;
    }
    let regex;
    try {
      regex = new RegExp(pattern, "iu");
    } catch {
      // A mensagem do motor de regex repetiria o padrão; só o número sai.
      throw new Error(`reserved-terms line ${index + 1} is not a valid pattern`);
    }
    terms.push({ id, regex });
  }
  return terms;
}

export function scanText(text, terms) {
  const hits = [];
  for (const [lineIndex, line] of text.split(/\r?\n/u).entries()) {
    for (const term of terms) {
      if (term.regex.test(line)) hits.push({ line: lineIndex + 1, term: term.id });
    }
  }
  return hits;
}

// Texto legível de um buffer: UTF-8 quando não há NUL; caso contrário, as
// sequências imprimíveis em ASCII/UTF-8 e em UTF-16LE (como `strings`), para
// que binários, Wasm e arquivos UTF-16 não escapem da varredura.
const COMPRESSED_MEDIA = [
  [0x89, 0x50, 0x4e, 0x47], // PNG
  [0x47, 0x49, 0x46, 0x38], // GIF
  [0xff, 0xd8, 0xff], // JPEG
  [0x52, 0x49, 0x46, 0x46], // RIFF (WebP, WAV)
  [0x50, 0x4b, 0x03, 0x04], // ZIP
  [0x1f, 0x8b], // gzip
  [0x77, 0x4f, 0x46, 0x32], // WOFF2
  [0x28, 0xb5, 0x2f, 0xfd], // zstd
];

function startsWith(buffer, magic) {
  return magic.every((byte, index) => buffer[index] === byte);
}

// Texto de metadados de um PNG (`tEXt`, `iTXt`): é onde ferramentas gravam
// software, autor e caminhos; o resto do arquivo é dado comprimido.
function pngText(buffer) {
  const texts = [];
  for (let offset = 8; offset + 12 <= buffer.length; ) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    if (type === "tEXt" || type === "iTXt") {
      texts.push(buffer.toString("utf8", offset + 8, offset + 8 + length).replaceAll("\0", " "));
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }
  return texts.join("\n");
}

export function readableText(buffer) {
  if (startsWith(buffer, COMPRESSED_MEDIA[0])) return { binary: true, text: pngText(buffer) };
  // Bytes comprimidos formam sequências imprimíveis ao acaso: varrê-los só
  // produziria falso positivo. Esses contêineres não guardam texto em claro.
  if (COMPRESSED_MEDIA.slice(1).some((magic) => startsWith(buffer, magic))) return { binary: true, text: "" };
  const head = buffer.subarray(0, 8000);
  const bom16 = head.length >= 2 && head[0] === 0xff && head[1] === 0xfe;
  if (!bom16 && !head.includes(0)) return { binary: false, text: buffer.toString("utf8") };
  const runs = [];
  const printable = /[\p{L}\p{N}\p{P}\p{S} \t]{4,}/gu;
  for (const decoded of [buffer.toString("latin1"), buffer.toString("utf8"), buffer.toString("utf16le")]) {
    for (const match of decoded.matchAll(printable)) runs.push(match[0]);
  }
  return { binary: true, text: runs.join("\n") };
}

function scanBuffer(buffer, terms, label, findings) {
  const { binary, text } = readableText(buffer);
  const reported = new Set();
  for (const hit of scanText(text, terms)) {
    if (!binary) {
      findings.push(`${label}:${hit.line} ${hit.term}`);
    } else if (!reported.has(hit.term)) {
      reported.add(hit.term);
      findings.push(`${label} (binary) ${hit.term}`);
    }
  }
}

function git(cwd, args, encoding = "utf8") {
  return execFileSync("git", args, { cwd, encoding, maxBuffer: 512 * 1024 * 1024 });
}

export function locateTerms(env = process.env, home = os.homedir()) {
  if (env.PROMETHEUS_RESERVED_TERMS) {
    const configured = env.PROMETHEUS_RESERVED_TERMS;
    if (!fs.existsSync(configured) || !fs.statSync(configured).isFile()) {
      throw new Error("PROMETHEUS_RESERVED_TERMS is set but does not name a readable file");
    }
    return configured;
  }
  const fallback = path.join(home, ".config", "prometheus", "reserved-terms.txt");
  return fs.existsSync(fallback) ? fallback : undefined;
}

function scanTree(cwd, terms, findings) {
  const files = git(cwd, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
    .split("\0")
    .filter(Boolean);
  for (const file of files) {
    for (const hit of scanText(file, terms)) findings.push(`${file} (path) ${hit.term}`);
    const absolute = path.join(cwd, file);
    if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) continue;
    scanBuffer(fs.readFileSync(absolute), terms, file, findings);
  }
}

function scanRange(cwd, range, terms, findings) {
  const commits = git(cwd, ["rev-list", "--reverse", range]).split(/\r?\n/u).filter(Boolean);
  const seenBlobs = new Set();
  for (const commit of commits) {
    const short = commit.slice(0, 12);
    for (const hit of scanText(git(cwd, ["log", "-1", "--format=%B", commit]), terms)) {
      findings.push(`commit ${short} message:${hit.line} ${hit.term}`);
    }
    // --raw -z: ":<modo> <modo> <blob antigo> <blob novo> <status>\0<path>[\0<path novo>]\0"
    const fields = git(cwd, ["diff-tree", "-r", "--root", "--no-commit-id", "--raw", "-z", "-M", commit]).split("\0");
    for (let index = 0; index < fields.length - 1; ) {
      const meta = fields[index].replace(/^:/u, "").split(" ");
      const status = meta[4] ?? "";
      const pathCount = /^[RC]/u.test(status) ? 2 : 1;
      const paths = fields.slice(index + 1, index + 1 + pathCount);
      index += 1 + pathCount;
      if (status.startsWith("D")) continue;
      const target = paths.at(-1);
      for (const hit of scanText(target, terms)) findings.push(`commit ${short} ${target} (path) ${hit.term}`);
      const blob = meta[3];
      if (!blob || /^0+$/u.test(blob) || seenBlobs.has(blob) || meta[1] === "160000") continue;
      seenBlobs.add(blob);
      scanBuffer(git(cwd, ["cat-file", "blob", blob], "buffer"), terms, `commit ${short} ${target}`, findings);
    }
  }
  return commits.length;
}

export function verifyReservedTerms({ terms, range, cwd = root }) {
  const findings = [];
  scanTree(cwd, terms, findings);
  const commits = range ? scanRange(cwd, range, terms, findings) : 0;
  return { findings, commits };
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const rangeIndex = process.argv.indexOf("--range");
  const range = rangeIndex > 0 ? process.argv[rangeIndex + 1] : undefined;
  const requireList = process.argv.includes("--require-list");
  try {
    const termsFile = locateTerms();
    if (!termsFile) {
      if (requireList) throw new Error("no reserved-terms list found and --require-list was given");
      console.log("reserved terms: no local list found; scan skipped");
    } else {
      const terms = parseTerms(fs.readFileSync(termsFile, "utf8"));
      const { findings, commits } = verifyReservedTerms({ terms, range });
      if (findings.length > 0) {
        console.error(`reserved terms found (${findings.length}):\n${findings.join("\n")}`);
        process.exitCode = 1;
      } else {
        console.log(`reserved terms verified: ${terms.length} terms${range ? `, ${commits} commits in ${range}` : ""}`);
      }
    }
  } catch (error) {
    console.error(`reserved terms: ${error.message}`);
    process.exitCode = 2;
  }
}
