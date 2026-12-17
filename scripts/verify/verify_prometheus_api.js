// Verifica a superfície pública da fachada PROMETHEUS (`prometheus-core`) — PX-0.3.
//
// Regras (ver docs/specifications/prometheus/DEPENDENCY_POLICY.md, DEPP-001):
//   API-1  a superfície pública da fachada (módulos, constantes, aliases, structs, enums,
//          traits, funções, métodos e impls) é igual ao inventário versionado em
//          prometheus/fixtures/public-api-v1.json; qualquer diferença reprova com um diff
//          legível, e só `--write` regenera o inventário, de forma deliberada;
//   API-2  nenhum tipo de crate de terceiros aparece em campo, assinatura, supertrait,
//          alias ou impl públicos da fachada. `glam` é proibido sem exceção; os demais só
//          aparecem num módulo registrado em REGISTERED_FACADE_BORROWS, com motivo e fase;
//   API-3  entrada obsoleta em REGISTERED_FACADE_BORROWS (sem empréstimo real) reprova, para
//          que a lista encolha quando a dívida é paga.
//
// Por que não `rustdoc --output-format json`: nesta toolchain estável (1.97.1) o formato JSON
// exige `-Z unstable-options`, isto é, nightly ou `RUSTC_BOOTSTRAP`, e o PROMETHEUS fixa a
// toolchain estável. O verificador lê o código-fonte com um tokenizador e um parser de itens
// próprios (Node puro, sem dependências e sem compilador). A análise é sintática e conservadora:
// tudo o que não sabe interpretar — macros em posição de item, `#[path]`, `cfg_attr`,
// predicados `cfg` fora de `test`/`feature`, globs de crates externos, blocos `extern`,
// `union` — reprova em vez de ser ignorado.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseManifest, parseWorkspaceSources } from "./verify_prometheus_layers.js";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const workspaceRoot = path.join(repositoryRoot, "prometheus");

export const FACADE_CRATE = "prometheus-core";
export const FIXTURE_SCHEMA = "prometheus-public-api/1";
export const FIXTURE_RELATIVE = "fixtures/public-api-v1.json";
export const ROOT_MODULE = "(root)";

// Crates de terceiros que a política conhece (DEPP-001). Um nome casa por igualdade ou como
// prefixo de família (`crossbeam` cobre `crossbeam-deque`, `crossbeam-channel`, ...).
export const KNOWN_EXTERNAL_CRATES = Object.freeze([
  "glam",
  "wgpu",
  "winit",
  "bytemuck",
  "blake3",
  "thiserror",
  "naga",
  "serde",
  "crossbeam",
  "pollster",
  "half",
  "libm",
  "tracing",
]);

// Estes crates nunca atravessam a fachada, e nenhuma entrada de REGISTERED_FACADE_BORROWS os
// libera.
export const FORBIDDEN_FACADE_CRATES = Object.freeze(["glam"]);

// Empréstimos registrados: crate de terceiros que aparece, de propósito e por tempo limitado,
// na superfície de um módulo da fachada. `phase` é a fase do roadmap que revisa o empréstimo.
// Cada linha é uma dívida declarada; nenhuma é permanente por omissão.
export const REGISTERED_FACADE_BORROWS = Object.freeze([
  {
    crate: "wgpu",
    module: "gpu",
    phase: "PX-2",
    reason: "RenderContext, ResourceFactory e o executor do grafo nomeiam tipos do backend gráfico",
  },
  {
    crate: "wgpu",
    module: "window",
    phase: "PX-2",
    reason: "AppWindow expõe a superfície e a configuração do backend gráfico",
  },
  {
    crate: "winit",
    module: "window",
    phase: "PX-2",
    reason: "AppWindow expõe o tipo de janela do sistema de janelas",
  },
  {
    crate: "bytemuck",
    module: "math",
    phase: "PX-2",
    reason: "os tipos de álgebra derivam Pod e Zeroable para o upload sem cópia de buffers",
  },
  {
    crate: "bytemuck",
    module: "alloc",
    phase: "PX-2",
    reason: "FrameArena::alloc_slice limita T a Pod",
  },
  {
    crate: "bytemuck",
    module: "ecs",
    phase: "PX-2",
    reason: "o trait Component herda Pod como supertrait",
  },
  {
    crate: "blake3",
    module: "testkit",
    phase: "PX-2",
    reason: "DeterminismHarness devolve e compara blake3::Hash",
  },
]);

// Derives de crates externos e o que a expansão publica na superfície. `null` significa que a
// expansão só implementa traits da biblioteca padrão, então nada do crate vaza.
const DERIVE_EFFECTS = new Map([
  ["thiserror::Error", null],
  ["bytemuck::Pod", "bytemuck"],
  ["bytemuck::Zeroable", "bytemuck"],
  ["bytemuck::AnyBitPattern", "bytemuck"],
  ["bytemuck::NoUninit", "bytemuck"],
  ["bytemuck::CheckedBitPattern", "bytemuck"],
  ["bytemuck::TransparentWrapper", "bytemuck"],
  ["serde::Serialize", "serde"],
  ["serde::Deserialize", "serde"],
]);
const STD_DERIVES = new Set(["Clone", "Copy", "Debug", "Default", "PartialEq", "Eq", "PartialOrd", "Ord", "Hash"]);

const STD_ROOTS = new Set(["std", "core", "alloc"]);
const PRIMITIVES = new Set([
  "u8", "u16", "u32", "u64", "u128", "usize", "i8", "i16", "i32", "i64", "i128", "isize",
  "f32", "f64", "bool", "char", "str",
]);
const PATH_KEYWORDS = new Set([
  "fn", "impl", "dyn", "mut", "const", "unsafe", "extern", "where", "for", "as", "in", "ref", "pub", "static",
  "async", "move", "type", "true", "false", "crate", "self", "super", "Self", "_",
]);

class ApiError extends Error {}

function display(file) {
  const relative = path.relative(repositoryRoot, file);
  return relative.startsWith("..") || path.isAbsolute(relative) ? file : relative.replaceAll("\\", "/");
}

function normalizeCrate(name) {
  return name.replaceAll("-", "_");
}

function familyOf(crateName) {
  const normalized = normalizeCrate(crateName);
  return KNOWN_EXTERNAL_CRATES.find((known) => normalized === known || normalized.startsWith(`${known}_`)) ?? normalized;
}

// ------------------------------------------------------------------------------------------
// Tokenizador
// ------------------------------------------------------------------------------------------

const IDENT_START = /[\p{L}_]/u;
const IDENT_BODY = /^[\p{L}\p{N}_]*/u;
const NUMBER = /(?:0[xX][0-9a-fA-F_]+|0[oO][0-7_]+|0[bB][01_]+|[0-9][0-9_]*(?:\.(?![.\p{L}_])[0-9_]*)?(?:[eE][+-]?[0-9_]+)?)(?:[a-zA-Z_][a-zA-Z0-9_]*)?/uy;
const RAW_STRING = /(?:br|cr|r)(#*)"/uy;
const SINGLE_PUNCT = new Set("+-*/%^!&|=<>@.,;:#$?~()[]{}".split(""));
const PAIRS = new Map([
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
]);
const CLOSERS = new Set([")", "]", "}"]);

// Tokens: { k: "id" | "lt" | "num" | "str" | "chr" | "p", t: texto, ws: houve espaço/comentário
// antes, line }. Comentários (inclusive de documentação) somem; `match` liga cada delimitador
// ao seu par.
export function tokenize(source, file = "<memory>") {
  const text = source.replace(/^﻿/u, "");
  const length = text.length;
  const tokens = [];
  let i = 0;
  let line = 1;
  let ws = false;
  const lexError = (message) => {
    throw new ApiError(`${file}:${line}: ${message}`);
  };
  const emit = (k, t, startLine) => {
    tokens.push({ k, t, ws, line: startLine });
    ws = false;
  };
  const readQuoted = (from, quote) => {
    let j = from + 1;
    while (j < length) {
      const ch = text[j];
      if (ch === "\\") {
        if (text[j + 1] === "\n") line += 1;
        j += 2;
        continue;
      }
      if (ch === "\n") line += 1;
      if (ch === quote) return j + 1;
      j += 1;
    }
    return lexError("unterminated literal");
  };
  // Devolve o fim de um literal de caractere que começa em `from` (no apóstrofo) ou -1.
  const readChar = (from) => {
    let j = from + 1;
    if (text[j] === "\\") {
      j += 1;
      if (text[j] === "u" && text[j + 1] === "{") {
        const close = text.indexOf("}", j);
        if (close < 0) return -1;
        j = close + 1;
      } else if (text[j] === "x") {
        j += 3;
      } else {
        j += 1;
      }
    } else {
      const codePoint = text.codePointAt(j);
      if (codePoint === undefined) return -1;
      j += codePoint > 0xffff ? 2 : 1;
    }
    return text[j] === "'" ? j + 1 : -1;
  };

  if (text.startsWith("#!") && text[2] !== "[") {
    while (i < length && text[i] !== "\n") i += 1;
  }

  while (i < length) {
    const c = text[i];
    if (c === "\n") {
      line += 1;
      i += 1;
      ws = true;
      continue;
    }
    if (/\s/u.test(c)) {
      i += 1;
      ws = true;
      continue;
    }
    if (c === "/" && text[i + 1] === "/") {
      while (i < length && text[i] !== "\n") i += 1;
      ws = true;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      let depth = 1;
      i += 2;
      while (i < length && depth > 0) {
        if (text[i] === "/" && text[i + 1] === "*") {
          depth += 1;
          i += 2;
        } else if (text[i] === "*" && text[i + 1] === "/") {
          depth -= 1;
          i += 2;
        } else {
          if (text[i] === "\n") line += 1;
          i += 1;
        }
      }
      if (depth > 0) lexError("unterminated block comment");
      ws = true;
      continue;
    }

    const startLine = line;
    if (c === '"') {
      const end = readQuoted(i, '"');
      emit("str", text.slice(i, end), startLine);
      i = end;
      continue;
    }
    if ((c === "b" || c === "c") && text[i + 1] === '"') {
      const end = readQuoted(i + 1, '"');
      emit("str", text.slice(i, end), startLine);
      i = end;
      continue;
    }
    if (c === "b" && text[i + 1] === "'") {
      const end = readChar(i + 1);
      if (end < 0) lexError("malformed byte literal");
      emit("chr", text.slice(i, end), startLine);
      i = end;
      continue;
    }
    if (c === "r" || c === "b" || c === "c") {
      RAW_STRING.lastIndex = i;
      const raw = RAW_STRING.exec(text);
      if (raw) {
        const closing = `"${raw[1]}`;
        const close = text.indexOf(closing, i + raw[0].length);
        if (close < 0) lexError("unterminated raw string");
        const end = close + closing.length;
        for (const ch of text.slice(i, end)) if (ch === "\n") line += 1;
        emit("str", text.slice(i, end), startLine);
        i = end;
        continue;
      }
    }
    if (c === "r" && text[i + 1] === "#" && IDENT_START.test(text[i + 2] ?? "")) {
      const body = IDENT_BODY.exec(text.slice(i + 2))[0];
      emit("id", `r#${body}`, startLine);
      i += 2 + body.length;
      continue;
    }
    if (IDENT_START.test(c)) {
      const body = IDENT_BODY.exec(text.slice(i))[0];
      emit("id", body, startLine);
      i += body.length;
      continue;
    }
    if (c === "'") {
      const end = readChar(i);
      if (end >= 0) {
        emit("chr", text.slice(i, end), startLine);
        i = end;
      } else {
        const body = IDENT_BODY.exec(text.slice(i + 1))[0];
        if (!body) lexError("stray apostrophe");
        emit("lt", `'${body}`, startLine);
        i += 1 + body.length;
      }
      continue;
    }
    if (c >= "0" && c <= "9") {
      NUMBER.lastIndex = i;
      const number = NUMBER.exec(text);
      emit("num", number[0], startLine);
      i += number[0].length;
      continue;
    }
    const three = text.slice(i, i + 3);
    if (three === "..=" || three === "...") {
      emit("p", three, startLine);
      i += 3;
      continue;
    }
    const two = text.slice(i, i + 2);
    if (two === "::" || two === "->" || two === "=>" || two === "..") {
      emit("p", two, startLine);
      i += 2;
      continue;
    }
    if (SINGLE_PUNCT.has(c)) {
      emit("p", c, startLine);
      i += 1;
      continue;
    }
    lexError(`unexpected character ${JSON.stringify(c)}`);
  }

  const match = new Int32Array(tokens.length).fill(-1);
  const stack = [];
  tokens.forEach((token, index) => {
    if (token.k !== "p") return;
    if (PAIRS.has(token.t)) {
      stack.push(index);
    } else if (CLOSERS.has(token.t)) {
      const open = stack.pop();
      if (open === undefined || PAIRS.get(tokens[open].t) !== token.t) {
        throw new ApiError(`${file}:${token.line}: unbalanced delimiter "${token.t}"`);
      }
      match[open] = index;
      match[index] = open;
    }
  });
  if (stack.length > 0) throw new ApiError(`${file}:${tokens[stack.at(-1)].line}: unbalanced delimiter`);
  return { tokens, match };
}

const isPunct = (token, text) => token !== undefined && token.k === "p" && token.t === text;
const isWord = (token, text) => token !== undefined && token.k === "id" && token.t === text;
const isOpener = (token) => token.k === "p" && PAIRS.has(token.t);
const isCloser = (token) => token.k === "p" && CLOSERS.has(token.t);

// Texto canônico de uma sequência de tokens: os espaços do original viram um espaço, a
// formatação de linhas/indentação some e a vírgula final antes de um fechamento é descartada.
export function printTokens(tokens) {
  const list = [...tokens];
  while (list.length > 0 && isPunct(list.at(-1), ",")) list.pop();
  let out = "";
  let last = null;
  for (let index = 0; index < list.length; index += 1) {
    const token = list[index];
    if (isPunct(token, ",") && list[index + 1] !== undefined && isCloser(list[index + 1])) continue;
    let space = last !== null && token.ws;
    if (last !== null) {
      if (isOpener(last) || isCloser(token)) space = false;
      if (token.k === "p" && (token.t === "," || token.t === ";" || token.t === ":")) space = false;
      if (last.k === "p" && (last.t === "," || last.t === ":")) space = true;
      if (isPunct(token, "::") || isPunct(last, "::")) space = false;
    }
    out += (space ? " " : "") + token.t;
    last = token;
  }
  return out;
}

// ------------------------------------------------------------------------------------------
// Atributos e cfg
// ------------------------------------------------------------------------------------------

function splitTopLevel(tokens, separator = ",") {
  const parts = [];
  let current = [];
  let depth = 0;
  for (const token of tokens) {
    if (isOpener(token)) depth += 1;
    else if (isCloser(token)) depth -= 1;
    if (depth === 0 && isPunct(token, separator)) {
      parts.push(current);
      current = [];
    } else {
      current.push(token);
    }
  }
  if (current.length > 0) parts.push(current);
  return parts;
}

function unquote(token) {
  return token.t.replace(/^"(.*)"$/su, "$1");
}

// Avalia `cfg(...)`: `test` é falso; `feature = "x"` consulta as features do crate; todo o
// resto reprova.
function evalCfg(tokens, features, where) {
  const unsupported = (what) => {
    throw new ApiError(`${where}: unsupported cfg predicate ${what}; only test and feature = "..." are understood`);
  };
  const parse = (list) => {
    const head = list[0];
    if (head === undefined || head.k !== "id") return unsupported(printTokens(list));
    if (head.t === "test") return false;
    if (head.t === "feature") {
      if (!isPunct(list[1], "=") || list[2]?.k !== "str") return unsupported(printTokens(list));
      return features.has(unquote(list[2]));
    }
    if (head.t === "all" || head.t === "any" || head.t === "not") {
      if (!isPunct(list[1], "(")) return unsupported(printTokens(list));
      const inner = list.slice(2, -1);
      const values = splitTopLevel(inner).map(parse);
      if (head.t === "all") return values.every(Boolean);
      if (head.t === "any") return values.some(Boolean);
      if (values.length !== 1) return unsupported(printTokens(list));
      return !values[0];
    }
    return unsupported(printTokens(list));
  };
  return parse(tokens);
}

// Resume os atributos de um item. `on` é falso quando algum `cfg` o exclui do build padrão.
function summarizeAttributes(attributes, features, file) {
  const summary = {
    on: true,
    derive: [],
    repr: [],
    nonExhaustive: false,
    mustUse: false,
    deprecated: false,
    macroExport: false,
  };
  for (const attribute of attributes) {
    const where = `${file}:${attribute.line}`;
    if (attribute.name === "cfg") {
      const inner = attribute.args.slice(1, -1);
      if (!evalCfg(inner, features, where)) summary.on = false;
    } else if (attribute.name === "cfg_attr") {
      throw new ApiError(`${where}: unsupported cfg_attr; write the attribute explicitly`);
    } else if (attribute.name === "path") {
      throw new ApiError(`${where}: unsupported #[path]; module files must follow the default layout`);
    } else if (attribute.name === "derive") {
      for (const part of splitTopLevel(attribute.args.slice(1, -1))) summary.derive.push(printTokens(part));
    } else if (attribute.name === "repr") {
      for (const part of splitTopLevel(attribute.args.slice(1, -1))) summary.repr.push(printTokens(part));
    } else if (attribute.name === "non_exhaustive") {
      summary.nonExhaustive = true;
    } else if (attribute.name === "must_use") {
      summary.mustUse = true;
    } else if (attribute.name === "deprecated") {
      summary.deprecated = true;
    } else if (attribute.name === "macro_export") {
      summary.macroExport = true;
    }
  }
  return summary;
}

// ------------------------------------------------------------------------------------------
// Parser de itens
// ------------------------------------------------------------------------------------------

class Cursor {
  constructor(tokens, match, file, features) {
    this.tokens = tokens;
    this.match = match;
    this.file = file;
    this.features = features;
  }

  fail(index, message) {
    const token = this.tokens[Math.min(index, this.tokens.length - 1)];
    throw new ApiError(`${this.file}:${token?.line ?? 1}: ${message}`);
  }

  punct(index, text) {
    return isPunct(this.tokens[index], text);
  }

  word(index, text) {
    return isWord(this.tokens[index], text);
  }

  // Primeiro índice em [from, end) que é um dos `stops` fora de agrupamentos. Em contexto de
  // tipo (`angle`), `<`/`>` também agrupam.
  scan(from, end, stops, angle = true) {
    let index = from;
    let depth = 0;
    while (index < end) {
      const token = this.tokens[index];
      if (token.k === "p") {
        if (depth === 0 && stops.includes(token.t)) return index;
        if (token.t === "(" || token.t === "[" || token.t === "{") {
          index = this.match[index] + 1;
          continue;
        }
        if (angle && token.t === "<") depth += 1;
        else if (angle && token.t === ">" && depth > 0) depth -= 1;
      } else if (token.k === "id" && depth === 0 && stops.includes(token.t)) {
        return index;
      }
      index += 1;
    }
    return end;
  }

  attributes(index) {
    const list = [];
    let next = index;
    while (this.punct(next, "#")) {
      let open = next + 1;
      let inner = false;
      if (this.punct(open, "!")) {
        inner = true;
        open += 1;
      }
      if (!this.punct(open, "[")) this.fail(next, "malformed attribute");
      const close = this.match[open];
      const body = this.tokens.slice(open + 1, close);
      let used = 0;
      let name = "";
      while (used < body.length && (body[used].k === "id" || isPunct(body[used], "::"))) {
        name += body[used].t;
        used += 1;
      }
      list.push({ inner, name, args: body.slice(used), line: this.tokens[next].line });
      next = close + 1;
    }
    return { list, next };
  }

  visibility(index) {
    if (!this.word(index, "pub")) return { vis: "private", next: index };
    if (this.punct(index + 1, "(")) {
      const probe = this.tokens[index + 2];
      if (probe !== undefined && probe.k === "id" && ["crate", "super", "self", "in"].includes(probe.t)) {
        return { vis: "restricted", next: this.match[index + 1] + 1 };
      }
    }
    return { vis: "pub", next: index + 1 };
  }

  generics(index) {
    if (!this.punct(index, "<")) return { tokens: [], next: index };
    let depth = 0;
    for (let at = index; at < this.tokens.length; at += 1) {
      const token = this.tokens[at];
      if (isOpener(token)) {
        at = this.match[at];
        continue;
      }
      if (isPunct(token, "<")) depth += 1;
      if (isPunct(token, ">")) {
        depth -= 1;
        if (depth === 0) return { tokens: this.tokens.slice(index, at + 1), next: at + 1 };
      }
    }
    return this.fail(index, "unterminated generic parameter list");
  }

  // `where ...` até `{`, `;` ou `=` fora de agrupamentos.
  whereClause(index, end) {
    if (!this.word(index, "where")) return { tokens: [], next: index };
    const stop = this.scan(index + 1, end, ["{", ";", "="]);
    return { tokens: this.tokens.slice(index + 1, stop), next: stop };
  }

  fields(open, close, named, ctx) {
    const result = [];
    let index = open + 1;
    while (index < close) {
      const attrs = this.attributes(index);
      index = attrs.next;
      const visibility = this.visibility(index);
      index = visibility.next;
      let name = null;
      if (named) {
        if (this.tokens[index]?.k !== "id" || !this.punct(index + 1, ":")) this.fail(index, "expected a field name");
        name = this.tokens[index].t;
        index += 2;
      }
      const end = this.scan(index, close, [","]);
      const summary = summarizeAttributes(attrs.list, ctx.features, this.file);
      if (summary.on) result.push({ name, vis: visibility.vis, type: this.tokens.slice(index, end) });
      index = end < close ? end + 1 : end;
    }
    return result;
  }

  fnItem(index, end) {
    const qualifiers = [];
    let at = index;
    while (this.tokens[at]?.k === "id" && ["const", "async", "unsafe", "extern", "default"].includes(this.tokens[at].t)) {
      qualifiers.push(this.tokens[at].t);
      at += 1;
      if (qualifiers.at(-1) === "extern" && this.tokens[at]?.k === "str") {
        qualifiers.push(this.tokens[at].t);
        at += 1;
      }
    }
    if (!this.word(at, "fn")) this.fail(at, "expected `fn`");
    const nameToken = this.tokens[at + 1];
    if (nameToken?.k !== "id") this.fail(at, "expected a function name");
    at += 2;
    const generics = this.generics(at);
    at = generics.next;
    if (!this.punct(at, "(")) this.fail(at, "expected the parameter list");
    const params = this.tokens.slice(at + 1, this.match[at]);
    at = this.match[at] + 1;
    let ret = [];
    if (this.punct(at, "->")) {
      const stop = this.scan(at + 1, end, ["where", "{", ";"]);
      ret = this.tokens.slice(at + 1, stop);
      at = stop;
    }
    const where = this.whereClause(at, end);
    at = where.next;
    let hasBody;
    if (this.punct(at, "{")) {
      hasBody = true;
      at = this.match[at] + 1;
    } else if (this.punct(at, ";")) {
      hasBody = false;
      at += 1;
    } else {
      this.fail(at, "expected a function body or `;`");
    }
    return {
      node: { kind: "fn", name: nameToken.t, qualifiers, generics: generics.tokens, params, ret, where: where.tokens, hasBody },
      next: at,
    };
  }

  constItem(index, end, isStatic) {
    let at = index + 1;
    let mutable = false;
    if (isStatic && this.word(at, "mut")) {
      mutable = true;
      at += 1;
    }
    const nameToken = this.tokens[at];
    if (nameToken?.k !== "id") this.fail(at, "expected a constant name");
    if (!this.punct(at + 1, ":")) this.fail(at, "expected a constant type");
    const typeEnd = this.scan(at + 2, end, ["=", ";"]);
    const type = this.tokens.slice(at + 2, typeEnd);
    let value = [];
    let next = typeEnd;
    if (this.punct(typeEnd, "=")) {
      const stop = this.scan(typeEnd + 1, end, [";"], false);
      value = this.tokens.slice(typeEnd + 1, stop);
      next = stop;
    }
    if (!this.punct(next, ";")) this.fail(next, "expected `;`");
    return {
      node: { kind: isStatic ? "static" : "const", name: nameToken.t, mutable, type, value },
      next: next + 1,
    };
  }

  typeItem(index, end) {
    const nameToken = this.tokens[index + 1];
    if (nameToken?.k !== "id") this.fail(index, "expected a type name");
    let at = index + 2;
    const generics = this.generics(at);
    at = generics.next;
    let bounds = [];
    if (this.punct(at, ":")) {
      const stop = this.scan(at + 1, end, ["where", "=", ";"]);
      bounds = this.tokens.slice(at + 1, stop);
      at = stop;
    }
    let where = this.whereClause(at, end);
    at = where.next;
    let target = [];
    if (this.punct(at, "=")) {
      const stop = this.scan(at + 1, end, ["where", ";"]);
      target = this.tokens.slice(at + 1, stop);
      at = stop;
      if (this.word(at, "where")) {
        where = this.whereClause(at, end);
        at = where.next;
      }
    }
    if (!this.punct(at, ";")) this.fail(at, "expected `;`");
    return {
      node: { kind: "type", name: nameToken.t, generics: generics.tokens, bounds, where: where.tokens, target },
      next: at + 1,
    };
  }

  useTree(index, prefix, bindings) {
    let at = index;
    if (this.punct(at, "::")) at += 1;
    const segments = [...prefix];
    for (;;) {
      if (this.punct(at, "{")) {
        const close = this.match[at];
        let inner = at + 1;
        while (inner < close) {
          inner = this.useTree(inner, segments, bindings);
          if (this.punct(inner, ",")) inner += 1;
        }
        return close + 1;
      }
      if (this.punct(at, "*")) {
        bindings.push({ segments: [...segments], name: "*", glob: true });
        return at + 1;
      }
      const token = this.tokens[at];
      if (token?.k !== "id") this.fail(at, "malformed use declaration");
      segments.push(token.t);
      at += 1;
      if (this.punct(at, "::")) {
        at += 1;
        continue;
      }
      break;
    }
    let name = segments.at(-1) === "self" ? segments.at(-2) : segments.at(-1);
    if (this.word(at, "as")) {
      name = this.tokens[at + 1]?.t ?? "_";
      at += 2;
    }
    if (segments.at(-1) === "self") segments.pop();
    bindings.push({ segments, name, glob: false });
    return at;
  }

  // Itens de um módulo (ou de um arquivo). Devolve só os itens ativos no build padrão.
  items(start, end, ctx) {
    const out = [];
    let index = start;
    let moduleOn = true;
    while (index < end) {
      const attrs = this.attributes(index);
      index = attrs.next;
      if (attrs.list.some((attribute) => attribute.inner)) {
        const inner = attrs.list.filter((attribute) => attribute.inner);
        if (!summarizeAttributes(inner, ctx.features, this.file).on) moduleOn = false;
        if (index >= end) break;
      }
      const outer = attrs.list.filter((attribute) => !attribute.inner);
      const summary = summarizeAttributes(outer, ctx.features, this.file);
      const line = this.tokens[index]?.line ?? 0;
      const visibility = this.visibility(index);
      index = visibility.next;
      const head = this.tokens[index];
      if (head === undefined) break;
      let parsed;
      const word = head.t;
      if (word === "use") {
        const bindings = [];
        const stop = this.scan(index + 1, end, [";"], false);
        this.useTree(index + 1, [], bindings);
        parsed = { node: { kind: "use", bindings }, next: stop + 1 };
      } else if (word === "mod") {
        parsed = this.moduleItem(index, ctx, summary.on);
      } else if (word === "struct") {
        parsed = this.structItem(index, end, ctx);
      } else if (word === "enum") {
        parsed = this.enumItem(index, end, ctx);
      } else if (word === "union" && this.tokens[index + 1]?.k === "id") {
        this.fail(index, "unsupported item: union");
      } else if (word === "trait" || ((word === "unsafe" || word === "auto") && this.word(index + 1, "trait"))) {
        parsed = this.traitItem(index, end, ctx);
      } else if (word === "type") {
        parsed = this.typeItem(index, end);
      } else if (word === "static") {
        parsed = this.constItem(index, end, true);
      } else if (word === "const" && !["fn", "unsafe", "async", "extern"].some((next) => this.word(index + 1, next))) {
        parsed = this.constItem(index, end, false);
      } else if (word === "impl" || (word === "unsafe" && this.word(index + 1, "impl"))) {
        parsed = this.implItem(index, end, ctx);
      } else if (["fn", "const", "async", "unsafe", "extern", "default"].includes(word)) {
        if (word === "extern" && (this.word(index + 1, "crate") || this.punct(index + 1, "{") || this.punct(index + 2, "{"))) {
          if (this.word(index + 1, "crate")) {
            const stop = this.scan(index, end, [";"], false);
            parsed = { node: { kind: "extern-crate" }, next: stop + 1 };
          } else {
            this.fail(index, "unsupported item: extern block");
          }
        } else {
          parsed = this.fnItem(index, end);
        }
      } else if (word === "macro_rules" && this.punct(index + 1, "!")) {
        const open = index + 3;
        let next = this.match[open] + 1;
        if (this.punct(next, ";")) next += 1;
        parsed = { node: { kind: "macro", name: this.tokens[index + 2]?.t, exported: summary.macroExport }, next };
      } else if (word === ";") {
        index += 1;
        continue;
      } else {
        this.fail(index, `unsupported item syntax near ${JSON.stringify(head.t)} (macro invocations in item position are not understood)`);
      }
      index = parsed.next;
      if (!summary.on) continue;
      parsed.node.vis = visibility.vis;
      parsed.node.attrs = summary;
      parsed.node.line = line;
      out.push(parsed.node);
    }
    return { items: out, moduleOn };
  }

  moduleItem(index, ctx, on) {
    const nameToken = this.tokens[index + 1];
    if (nameToken?.k !== "id") this.fail(index, "expected a module name");
    if (this.punct(index + 2, ";")) return { node: { kind: "mod", name: nameToken.t, body: null }, next: index + 3 };
    if (!this.punct(index + 2, "{")) this.fail(index, "expected `;` or `{` after the module name");
    const close = this.match[index + 2];
    // Módulos desligados por cfg (como `mod tests`) não são interpretados.
    if (!on) return { node: { kind: "mod", name: nameToken.t, body: { items: [], moduleOn: false } }, next: close + 1 };
    const body = this.items(index + 3, close, ctx);
    return { node: { kind: "mod", name: nameToken.t, body }, next: close + 1 };
  }

  structItem(index, end, ctx) {
    const nameToken = this.tokens[index + 1];
    if (nameToken?.k !== "id") this.fail(index, "expected a struct name");
    let at = index + 2;
    const generics = this.generics(at);
    at = generics.next;
    let where = this.whereClause(at, end);
    at = where.next;
    let shape;
    let fields = [];
    if (this.punct(at, "{")) {
      shape = "named";
      fields = this.fields(at, this.match[at], true, ctx);
      at = this.match[at] + 1;
    } else if (this.punct(at, "(")) {
      shape = "tuple";
      fields = this.fields(at, this.match[at], false, ctx);
      at = this.match[at] + 1;
      if (this.word(at, "where")) {
        where = this.whereClause(at, end);
        at = where.next;
      }
      if (!this.punct(at, ";")) this.fail(at, "expected `;`");
      at += 1;
    } else if (this.punct(at, ";")) {
      shape = "unit";
      at += 1;
    } else {
      this.fail(at, "malformed struct");
    }
    return { node: { kind: "struct", name: nameToken.t, generics: generics.tokens, where: where.tokens, shape, fields }, next: at };
  }

  enumItem(index, end, ctx) {
    const nameToken = this.tokens[index + 1];
    if (nameToken?.k !== "id") this.fail(index, "expected an enum name");
    let at = index + 2;
    const generics = this.generics(at);
    at = generics.next;
    const where = this.whereClause(at, end);
    at = where.next;
    if (!this.punct(at, "{")) this.fail(at, "expected the enum body");
    const close = this.match[at];
    const variants = [];
    let cursor = at + 1;
    while (cursor < close) {
      const attrs = this.attributes(cursor);
      cursor = attrs.next;
      const variantName = this.tokens[cursor];
      if (variantName?.k !== "id") this.fail(cursor, "expected a variant name");
      cursor += 1;
      let shape = "unit";
      let fields = [];
      let discriminant = [];
      if (this.punct(cursor, "(")) {
        shape = "tuple";
        fields = this.fields(cursor, this.match[cursor], false, ctx);
        cursor = this.match[cursor] + 1;
      } else if (this.punct(cursor, "{")) {
        shape = "named";
        fields = this.fields(cursor, this.match[cursor], true, ctx);
        cursor = this.match[cursor] + 1;
      }
      if (this.punct(cursor, "=")) {
        const stop = this.scan(cursor + 1, close, [","], false);
        discriminant = this.tokens.slice(cursor + 1, stop);
        cursor = stop;
      }
      if (this.punct(cursor, ",")) cursor += 1;
      if (summarizeAttributes(attrs.list, ctx.features, this.file).on) {
        variants.push({ name: variantName.t, shape, fields, discriminant });
      }
    }
    return { node: { kind: "enum", name: nameToken.t, generics: generics.tokens, where: where.tokens, variants }, next: close + 1 };
  }

  // Itens de trait e de impl: fn, const e type.
  associatedItems(open, close, ctx) {
    const out = [];
    let index = open + 1;
    while (index < close) {
      const attrs = this.attributes(index);
      index = attrs.next;
      const summary = summarizeAttributes(attrs.list, ctx.features, this.file);
      const line = this.tokens[index]?.line ?? 0;
      const visibility = this.visibility(index);
      index = visibility.next;
      const head = this.tokens[index];
      if (head === undefined) break;
      let parsed;
      if (head.t === "type" && head.k === "id") {
        parsed = this.typeItem(index, close);
      } else if (head.t === "const" && !["fn", "unsafe", "async", "extern"].some((next) => this.word(index + 1, next))) {
        parsed = this.constItem(index, close, false);
      } else if (["fn", "const", "async", "unsafe", "extern", "default"].includes(head.t)) {
        parsed = this.fnItem(index, close);
      } else {
        this.fail(index, `unsupported associated item syntax near ${JSON.stringify(head.t)}`);
      }
      index = parsed.next;
      if (!summary.on) continue;
      parsed.node.vis = visibility.vis;
      parsed.node.attrs = summary;
      parsed.node.line = line;
      out.push(parsed.node);
    }
    return out;
  }

  traitItem(index, end, ctx) {
    let at = index;
    const qualifiers = [];
    while (!this.word(at, "trait")) {
      qualifiers.push(this.tokens[at].t);
      at += 1;
    }
    const nameToken = this.tokens[at + 1];
    if (nameToken?.k !== "id") this.fail(at, "expected a trait name");
    at += 2;
    const generics = this.generics(at);
    at = generics.next;
    let supertraits = [];
    if (this.punct(at, ":")) {
      const stop = this.scan(at + 1, end, ["where", "{"]);
      supertraits = this.tokens.slice(at + 1, stop);
      at = stop;
    }
    const where = this.whereClause(at, end);
    at = where.next;
    if (!this.punct(at, "{")) this.fail(at, "expected the trait body");
    const close = this.match[at];
    const members = this.associatedItems(at, close, ctx);
    return {
      node: { kind: "trait", name: nameToken.t, qualifiers, generics: generics.tokens, supertraits, where: where.tokens, members },
      next: close + 1,
    };
  }

  implItem(index, end, ctx) {
    let at = index;
    const qualifiers = [];
    if (this.word(at, "unsafe")) {
      qualifiers.push("unsafe");
      at += 1;
    }
    at += 1; // `impl`
    const generics = this.generics(at);
    at = generics.next;
    if (this.word(at, "const")) at += 1;
    let negative = false;
    if (this.punct(at, "!")) {
      negative = true;
      at += 1;
    }
    const headerEnd = this.scan(at, end, ["where", "{"]);
    const header = this.tokens.slice(at, headerEnd);
    at = headerEnd;
    const where = this.whereClause(at, end);
    at = where.next;
    if (!this.punct(at, "{")) this.fail(at, "expected the impl body");
    const close = this.match[at];
    const members = this.associatedItems(at, close, ctx);
    // `Trait for Tipo`: o `for` de nível zero separa trait de tipo (`for<'a>` não conta).
    let forAt = -1;
    let depth = 0;
    for (let probe = 0; probe < header.length; probe += 1) {
      const token = header[probe];
      if (isOpener(token)) {
        let balance = 1;
        while (balance > 0 && probe + 1 < header.length) {
          probe += 1;
          if (isOpener(header[probe])) balance += 1;
          else if (isCloser(header[probe])) balance -= 1;
        }
        continue;
      }
      if (isPunct(token, "<")) depth += 1;
      else if (isPunct(token, ">") && depth > 0) depth -= 1;
      else if (depth === 0 && isWord(token, "for") && !isPunct(header[probe + 1], "<")) {
        forAt = probe;
        break;
      }
    }
    const traitTokens = forAt >= 0 ? header.slice(0, forAt) : [];
    const selfTokens = forAt >= 0 ? header.slice(forAt + 1) : header;
    return {
      node: {
        kind: "impl",
        qualifiers,
        negative,
        generics: generics.tokens,
        traitTokens,
        selfTokens,
        where: where.tokens,
        members,
      },
      next: close + 1,
    };
  }
}

// ------------------------------------------------------------------------------------------
// Manifestos, features e módulos
// ------------------------------------------------------------------------------------------

function parseMembers(manifest) {
  const block = manifest.match(/^\s*members\s*=\s*\[([\s\S]*?)\]/mu);
  if (!block) return [];
  return [...block[1].matchAll(/"([^"]+)"/gu)].map((match) => match[1]);
}

// `[features]`: nome -> lista de strings. Aceita listas em várias linhas.
export function parseFeatures(source) {
  const features = new Map();
  const section = source.match(/^\[features\]\s*\r?\n([\s\S]*?)(?=^\[|(?![\s\S]))/mu);
  if (!section) return features;
  const body = section[1].replace(/(?:^|\s)#.*$/gmu, "");
  for (const entry of body.matchAll(/^\s*("[^"]+"|[A-Za-z0-9_-]+)\s*=\s*\[([\s\S]*?)\]/gmu)) {
    features.set(
      entry[1].replace(/^"(.*)"$/u, "$1"),
      [...entry[2].matchAll(/"([^"]*)"/gu)].map((value) => value[1]),
    );
  }
  return features;
}

function listFeatures(spec) {
  const match = spec.match(/\bfeatures\s*=\s*\[([^\]]*)\]/u);
  return match ? [...match[1].matchAll(/"([^"]*)"/gu)].map((value) => value[1]) : [];
}

function expandFeatures(table, seeds) {
  const enabled = new Set();
  const queue = [...seeds];
  while (queue.length > 0) {
    const feature = queue.pop();
    if (enabled.has(feature)) continue;
    enabled.add(feature);
    for (const implied of table.get(feature) ?? []) {
      if (!implied.includes("/") && !implied.startsWith("dep:")) queue.push(implied);
    }
  }
  return enabled;
}

class Workspace {
  constructor(root) {
    this.root = root;
    this.crates = new Map();
    this.errors = [];
  }

  relative(file) {
    return path.relative(this.root, file).replaceAll("\\", "/");
  }

  load() {
    const manifestPath = path.join(this.root, "Cargo.toml");
    if (!existsSync(manifestPath)) {
      this.errors.push(`${manifestPath}: workspace manifest is missing`);
      return;
    }
    const workspaceSource = readFileSync(manifestPath, "utf8");
    const members = [];
    for (const member of parseMembers(workspaceSource)) {
      const manifestFile = path.join(this.root, member, "Cargo.toml");
      if (!existsSync(manifestFile)) {
        this.errors.push(`${member}: Cargo.toml is missing`);
        continue;
      }
      const source = readFileSync(manifestFile, "utf8");
      const manifest = parseManifest(source);
      members.push({ member, dir: path.join(this.root, member), source, manifest });
    }

    const workspaceDeps = parseWorkspaceSources(workspaceSource);
    const byPackage = new Map(members.filter((entry) => entry.manifest.name).map((entry) => [entry.manifest.name, entry]));
    for (const entry of members) {
      const name = entry.manifest.name;
      if (!name) continue;
      const featureTable = parseFeatures(entry.source);
      // Features unificadas: padrão + as que qualquer membro pede para este crate.
      const seeds = new Set(featureTable.get("default") ?? []);
      for (const dependency of workspaceDeps) {
        if (dependency.package === name) for (const feature of listFeatures(dependency.spec)) seeds.add(feature);
      }
      for (const other of members) {
        for (const dependency of other.manifest.dependencies) {
          if (dependency.package === name && dependency.kind === "dependencies") {
            for (const feature of listFeatures(dependency.spec)) seeds.add(feature);
          }
        }
      }
      const externs = new Set();
      const internals = new Map();
      for (const dependency of entry.manifest.dependencies) {
        if (dependency.kind !== "dependencies") continue;
        const key = normalizeCrate(dependency.name);
        if (byPackage.has(dependency.package)) internals.set(key, dependency.package);
        else externs.add(key);
      }
      this.crates.set(name, {
        name,
        ident: normalizeCrate(name),
        member: entry.member,
        dir: entry.dir,
        features: expandFeatures(featureTable, seeds),
        externs,
        internals,
        root: null,
        impls: [],
        implIndex: null,
        publicItems: null,
      });
    }
  }

  parseCrate(model) {
    const lib = path.join(model.dir, "src", "lib.rs");
    if (!existsSync(lib)) return;
    model.root = this.loadFile(model, lib, null, "pub", path.join(model.dir, "src"));
  }

  loadFile(model, file, parent, vis, childDir, name = "") {
    const { tokens, match } = tokenize(readFileSync(file, "utf8"), this.relative(file));
    const cursor = new Cursor(tokens, match, this.relative(file), model.features);
    const body = cursor.items(0, tokens.length, { features: model.features });
    return this.buildModule(model, parent, name, vis, body, childDir, file);
  }

  buildModule(model, parent, name, vis, body, childDir, file) {
    const module = { name, parent, vis, model, items: [], uses: [], impls: [], children: new Map(), childDir, file };
    if (!body.moduleOn) return module;
    for (const item of body.items) {
      if (item.kind === "use") {
        for (const binding of item.bindings) module.uses.push({ ...binding, vis: item.vis, line: item.line });
      } else if (item.kind === "impl") {
        module.impls.push(item);
        model.impls.push({ module, impl: item });
      } else if (item.kind === "mod") {
        const directory = path.join(childDir, item.name);
        let child;
        if (item.body) {
          child = this.buildModule(model, module, item.name, item.vis, item.body, directory, file);
        } else {
          const plain = path.join(childDir, `${item.name}.rs`);
          const nested = path.join(childDir, item.name, "mod.rs");
          const found = [plain, nested].filter((candidate) => existsSync(candidate));
          if (found.length !== 1) {
            throw new ApiError(`${this.relative(file)}:${item.line}: module ${item.name} must have exactly one of ${item.name}.rs or ${item.name}/mod.rs`);
          }
          child = this.loadFile(model, found[0], module, item.vis, directory, item.name);
        }
        module.children.set(item.name, child);
      } else if (item.kind === "macro") {
        if (item.exported) {
          throw new ApiError(`${this.relative(file)}:${item.line}: #[macro_export] macros are not supported in the facade surface`);
        }
      } else if (item.kind !== "extern-crate") {
        module.items.push(item);
      }
    }
    return module;
  }
}

// ------------------------------------------------------------------------------------------
// Resolução de nomes
// ------------------------------------------------------------------------------------------

const DEFINING_KINDS = new Set(["struct", "enum", "trait", "type", "const", "static", "fn"]);

class Resolver {
  constructor(workspace) {
    this.workspace = workspace;
    this.byIdent = new Map([...workspace.crates.values()].map((model) => [model.ident, model]));
  }

  // `publicOnly` vale para cada passo do caminho; o alvo de um `pub use` é resolvido de dentro
  // do crate, sem restrição de visibilidade.
  lookup(module, name, publicOnly, seen = new Set()) {
    for (const item of module.items) {
      if (item.name === name && DEFINING_KINDS.has(item.kind) && (!publicOnly || item.vis === "pub")) {
        return { kind: "item", module, item };
      }
    }
    const child = module.children.get(name);
    if (child && (!publicOnly || child.vis === "pub")) return { kind: "module", module: child };
    for (const binding of module.uses) {
      if (binding.glob || binding.name !== name || (publicOnly && binding.vis !== "pub")) continue;
      const guard = `${module.file}\u0000${module.name}\u0000${name}`;
      if (seen.has(guard)) return { kind: "unresolved", reason: "cyclic use" };
      const next = new Set(seen).add(guard);
      return this.resolve(module, binding.segments, false, next);
    }
    for (const binding of module.uses) {
      if (!binding.glob || (publicOnly && binding.vis !== "pub")) continue;
      const target = this.resolve(module, binding.segments, false, seen);
      if (target.kind === "module") {
        const found = this.lookup(target.module, name, true, seen);
        if (found.kind !== "unresolved") return found;
      }
    }
    return { kind: "unresolved", reason: `${name} not found` };
  }

  resolve(module, segments, publicOnly, seen = new Set()) {
    if (segments.length === 0) return { kind: "module", module };
    let current;
    let index = 1;
    const first = segments[0];
    if (first === "crate") {
      current = { kind: "module", module: module.model.root };
    } else if (first === "self") {
      current = { kind: "module", module };
    } else if (first === "super") {
      current = { kind: "module", module: module.parent ?? module };
      while (segments[index] === "super") {
        current = { kind: "module", module: current.module.parent ?? current.module };
        index += 1;
      }
    } else if (this.byIdent.has(first) && module.model.internals.has(first)) {
      const target = this.byIdent.get(module.model.internals.get(first).replaceAll("-", "_"));
      current = target?.root ? { kind: "module", module: target.root } : { kind: "unresolved", reason: `${first} has no library` };
      publicOnly = true;
    } else if (STD_ROOTS.has(first) || module.model.externs.has(first)) {
      return { kind: "external", path: segments.join("::") };
    } else {
      current = this.lookup(module, first, false, seen);
      if (current.kind === "unresolved" && module.parent === null) {
        // 2018: um nome que não é local nem de crate conhecido é tratado como externo.
        return { kind: "external", path: segments.join("::") };
      }
    }
    for (; index < segments.length; index += 1) {
      if (current.kind !== "module") return { kind: "unresolved", reason: `${segments.slice(0, index).join("::")} is not a module` };
      current = this.lookup(current.module, segments[index], publicOnly, seen);
      if (current.kind === "unresolved" || current.kind === "external") return current;
    }
    return current;
  }

  // Itens alcançáveis por caminho público a partir da raiz do crate.
  publicItems(model) {
    if (model.publicItems) return model.publicItems;
    const items = new Set();
    const visited = new Set();
    const walk = (module) => {
      if (visited.has(module)) return;
      visited.add(module);
      for (const item of module.items) if (item.vis === "pub") items.add(item);
      for (const binding of module.uses) {
        if (binding.vis !== "pub") continue;
        if (binding.glob) {
          const target = this.resolve(module, binding.segments, false);
          if (target.kind === "module" && target.module.model === module.model) walk(target.module);
          continue;
        }
        const target = this.resolve(module, binding.segments, false);
        if (target.kind === "item") items.add(target.item);
        else if (target.kind === "module" && target.module.model === module.model) walk(target.module);
      }
      for (const child of module.children.values()) if (child.vis === "pub") walk(child);
    };
    walk(model.root);
    model.publicItems = items;
    return items;
  }

  // Raiz do caminho de um tipo: `&mut a::b::Tipo<..>` -> ["a", "b", "Tipo"].
  pathRoot(tokens) {
    let index = 0;
    while (
      index < tokens.length &&
      (tokens[index].k === "lt" ||
        isPunct(tokens[index], "&") ||
        isPunct(tokens[index], "*") ||
        ["mut", "const", "dyn", "unsafe"].some((word) => isWord(tokens[index], word)))
    ) {
      index += 1;
    }
    if (tokens[index]?.k !== "id" && !isPunct(tokens[index], "::")) return [];
    const segments = [];
    if (isPunct(tokens[index], "::")) index += 1;
    while (tokens[index]?.k === "id") {
      segments.push(tokens[index].t);
      index += 1;
      if (isPunct(tokens[index], "::")) index += 1;
      else break;
    }
    return segments;
  }

  // Impls do crate agrupados pelo item local a que pertencem: o tipo implementador ou, se ele
  // não é local, o trait local público.
  implsOf(model, item) {
    if (!model.implIndex) {
      model.implIndex = new Map();
      const publicItems = this.publicItems(model);
      for (const { module, impl } of model.impls) {
        const selfPath = this.pathRoot(impl.selfTokens);
        const selfTarget = selfPath.length > 0 ? this.resolve(module, selfPath, false) : { kind: "unresolved" };
        let owner = null;
        if (selfTarget.kind === "item" && selfTarget.module.model === model) {
          owner = selfTarget.item;
        }
        const traitPath = this.pathRoot(impl.traitTokens);
        if (traitPath.length > 0) {
          const traitTarget = this.resolve(module, traitPath, false);
          // Trait local fora da superfície pública (selado): a implementação não é API.
          if (traitTarget.kind === "item" && traitTarget.module.model === model) {
            if (!publicItems.has(traitTarget.item)) continue;
            owner ??= traitTarget.item;
          }
        }
        if (owner === null) continue;
        if (!model.implIndex.has(owner)) model.implIndex.set(owner, []);
        model.implIndex.get(owner).push({ module, impl });
      }
    }
    return model.implIndex.get(item) ?? [];
  }
}

// ------------------------------------------------------------------------------------------
// Extração das linhas canônicas e dos empréstimos externos
// ------------------------------------------------------------------------------------------

function literalOnly(tokens) {
  const allowed = new Set(["+", "-", "*", "/", "%", "(", ")", "<", ">", "|", "&", "^", "!"]);
  return (
    tokens.length > 0 &&
    tokens.every(
      (token) =>
        token.k === "num" ||
        token.k === "str" ||
        token.k === "chr" ||
        (token.k === "p" && allowed.has(token.t)) ||
        (token.k === "id" && (token.t === "true" || token.t === "false")),
    )
  );
}

const withGenerics = (name, generics) => `${name}${printTokens(generics)}`;
const withWhere = (text, where) => (where.length > 0 ? `${text} where ${printTokens(where)}` : text);

function attributePrefix(summary) {
  const parts = [];
  if (summary.derive.length > 0) parts.push(`#[derive(${summary.derive.join(", ")})]`);
  if (summary.repr.length > 0) parts.push(`#[repr(${summary.repr.join(", ")})]`);
  if (summary.nonExhaustive) parts.push("#[non_exhaustive]");
  if (summary.mustUse) parts.push("#[must_use]");
  if (summary.deprecated) parts.push("#[deprecated]");
  return parts.length > 0 ? `${parts.join(" ")} ` : "";
}

function fieldList(fields, shape) {
  if (shape === "named") {
    const pub = fields.filter((field) => field.vis === "pub").map((field) => `${field.name}: ${printTokens(field.type)}`);
    const hidden = fields.some((field) => field.vis !== "pub");
    return pub.length === 0 && !hidden ? "{}" : `{ ${[...pub.map((text) => `pub ${text}`), ...(hidden ? [".."] : [])].join(", ")} }`;
  }
  return `(${fields.map((field) => (field.vis === "pub" ? `pub ${printTokens(field.type)}` : "_")).join(", ")})`;
}

function fnSignature(node, nameOverride) {
  const qualifiers = node.qualifiers.length > 0 ? `${node.qualifiers.join(" ")} ` : "";
  const ret = node.ret.length > 0 ? ` -> ${printTokens(node.ret)}` : "";
  const head = `${qualifiers}fn ${nameOverride ?? node.name}${printTokens(node.generics)}(${printTokens(node.params)})${ret}`;
  return withWhere(head, node.where);
}

function surfaceOfFn(node) {
  return [...node.generics, ...node.params, ...node.ret, ...node.where];
}

function constLine(node) {
  const base = `${node.kind === "static" ? (node.mutable ? "static mut" : "static") : "const"} ${node.name}: ${printTokens(node.type)}`;
  return node.kind === "const" && literalOnly(node.value) ? `${base} = ${printTokens(node.value)}` : base;
}

function typeAliasLine(node) {
  const head = `type ${withGenerics(node.name, node.generics)}${node.bounds.length > 0 ? `: ${printTokens(node.bounds)}` : ""}`;
  return withWhere(node.target.length > 0 ? `${head} = ${printTokens(node.target)}` : head, node.where);
}

class Describer {
  constructor(workspace, resolver) {
    this.workspace = workspace;
    this.resolver = resolver;
  }

  // Empréstimos externos citados pelos tokens de superfície, resolvendo `use` e aliases locais.
  scan(tokens, module, seen = new Set()) {
    const found = [];
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index];
      if (token.k !== "id" || PATH_KEYWORDS.has(token.t)) continue;
      const before = tokens[index - 1];
      if (isPunct(before, "::") && index >= 2 && (tokens[index - 2].k === "id" || isPunct(tokens[index - 2], ">"))) continue;
      if (isPunct(tokens[index + 1], ":") && /^[a-z_]/u.test(token.t)) continue;
      if (PRIMITIVES.has(token.t) || STD_ROOTS.has(token.t)) continue;
      const segments = [token.t];
      let cursor = index;
      while (isPunct(tokens[cursor + 1], "::") && tokens[cursor + 2]?.k === "id") {
        segments.push(tokens[cursor + 2].t);
        cursor += 2;
      }
      this.classify(segments, module, found, seen);
    }
    return found;
  }

  classify(segments, module, found, seen) {
    const model = module.model;
    const binding = module.uses.find((use) => !use.glob && use.name === segments[0]);
    const full = binding ? [...binding.segments, ...segments.slice(1)] : segments;
    const head = full[0];
    if (head === "Self" || STD_ROOTS.has(head) || PRIMITIVES.has(head)) return;
    // Um alias de tipo (`type Inner = glam::Vec3;`), no mesmo módulo, em outro módulo ou em outro crate
    // do workspace, vale pelo seu alvo: é ele que aparece na superfície. Qualquer outro item local
    // (struct, enum, trait) não é empréstimo.
    const target = this.resolver.resolve(module, full, false);
    if (target.kind === "item") {
      if (target.item.kind === "type" && !seen.has(target.item)) {
        found.push(...this.scan(target.item.target, target.module, new Set(seen).add(target.item)));
      }
      return;
    }
    if (target.kind === "module" || ["crate", "self", "super"].includes(head)) return;
    if (model.internals.has(head)) return;
    if (model.externs.has(head) || KNOWN_EXTERNAL_CRATES.some((known) => head === known || head.startsWith(`${known}_`))) {
      found.push({ family: familyOf(head), path: full.join("::") });
      return;
    }
    // Um caminho `nome::Algo` cujo `nome` não é módulo nem item daqui, nem importado, nem da std é
    // um crate que a política não conhece: fica sem registro e, portanto, reprova. Com um glob
    // (`use ...::*`) no módulo o nome pode vir dele, e a heurística não afirma nada.
    const lowercaseHead = /^[a-z][a-z0-9_]*$/u.test(head);
    const local = module.children.has(head) || module.items.some((item) => item.name === head);
    if (full.length >= 2 && lowercaseHead && !local && !module.uses.some((use) => use.glob)) {
      found.push({ family: familyOf(head), path: full.join("::") });
    }
  }

  // Derives: o que a expansão publica na superfície.
  deriveBorrows(derives, module) {
    const found = [];
    for (const derive of derives) {
      const segments = derive.split("::");
      const binding = module.uses.find((use) => !use.glob && use.name === segments[0]);
      const full = binding ? [...binding.segments, ...segments.slice(1)] : segments;
      const key = full.join("::");
      if (full.length === 1 && STD_DERIVES.has(full[0])) continue;
      if (STD_ROOTS.has(full[0])) continue;
      if (DERIVE_EFFECTS.has(key)) {
        const family = DERIVE_EFFECTS.get(key);
        if (family) found.push({ family, path: key });
        continue;
      }
      const head = full[0];
      if (module.model.externs.has(head) || KNOWN_EXTERNAL_CRATES.includes(head)) found.push({ family: familyOf(head), path: key });
      else throw new ApiError(`${module.file}: unknown derive ${derive}; teach DERIVE_EFFECTS what its expansion exposes`);
    }
    return found;
  }

  line(text, surface, module, extra = []) {
    return { text, borrows: [...this.scan(surface, module), ...extra] };
  }

  describeItem(name, def) {
    const { item, module } = def;
    const lines = [];
    const model = module.model;
    const add = (text, surface, extra) => lines.push(this.line(text, surface, module, extra));
    const derived = (summary) => this.deriveBorrows(summary.derive, module);

    if (item.kind === "struct") {
      const surface = [...item.generics, ...item.where, ...item.fields.filter((field) => field.vis === "pub").flatMap((field) => field.type)];
      const body = item.shape === "unit" ? ";" : fieldList(item.fields, item.shape);
      const head = withWhere(`${attributePrefix(item.attrs)}struct ${withGenerics(name, item.generics)}`, item.where);
      add(item.shape === "named" || item.shape === "unit" ? `${head} ${body}`.replace(" ;", ";") : `${head}${body}`, surface, derived(item.attrs));
    } else if (item.kind === "enum") {
      const variants = item.variants.map((variant) => {
        let text = variant.name;
        if (variant.shape === "tuple") text += `(${variant.fields.map((field) => printTokens(field.type)).join(", ")})`;
        if (variant.shape === "named") text += ` { ${variant.fields.map((field) => `${field.name}: ${printTokens(field.type)}`).join(", ")} }`;
        if (variant.discriminant.length > 0) text += ` = ${printTokens(variant.discriminant)}`;
        return text;
      });
      const surface = [
        ...item.generics,
        ...item.where,
        ...item.variants.flatMap((variant) => variant.fields.flatMap((field) => field.type)),
      ];
      const head = withWhere(`${attributePrefix(item.attrs)}enum ${withGenerics(name, item.generics)}`, item.where);
      add(`${head} { ${variants.join(", ")} }`, surface, derived(item.attrs));
    } else if (item.kind === "trait") {
      const prefix = item.qualifiers.length > 0 ? `${item.qualifiers.join(" ")} ` : "";
      const supers = item.supertraits.length > 0 ? `: ${printTokens(item.supertraits)}` : "";
      const head = withWhere(`${attributePrefix(item.attrs)}${prefix}trait ${withGenerics(name, item.generics)}${supers}`, item.where);
      add(head, [...item.generics, ...item.supertraits, ...item.where]);
      for (const member of item.members) {
        const label = `trait ${name} :: `;
        if (member.kind === "fn") {
          add(`${label}${fnSignature(member)}${member.hasBody ? " { .. }" : ""}`, surfaceOfFn(member));
        } else if (member.kind === "type") {
          add(`${label}${typeAliasLine(member)}`, [...member.generics, ...member.bounds, ...member.where, ...member.target]);
        } else if (member.kind === "const") {
          add(`${label}${constLine(member)}`, member.type);
        }
      }
    } else if (item.kind === "type") {
      add(typeAliasLine({ ...item, name }), [...item.generics, ...item.bounds, ...item.where, ...item.target]);
    } else if (item.kind === "const" || item.kind === "static") {
      add(constLine({ ...item, name }), item.type);
    } else if (item.kind === "fn") {
      const mustUse = item.attrs.mustUse ? "#[must_use] " : "";
      add(`${mustUse}${fnSignature(item, name)}`, surfaceOfFn(item));
    }

    if (item.kind === "struct" || item.kind === "enum" || item.kind === "trait") {
      for (const { module: implModule, impl } of this.resolver.implsOf(model, item)) {
        this.describeImpl(impl, implModule, lines);
      }
    }
    return lines;
  }

  describeImpl(impl, module, lines) {
    if (impl.negative) return;
    const generics = printTokens(impl.generics);
    const header = withWhere(
      `${impl.qualifiers.join(" ")}${impl.qualifiers.length > 0 ? " " : ""}impl${generics} ${impl.traitTokens.length > 0 ? `${printTokens(impl.traitTokens)} for ` : ""}${printTokens(impl.selfTokens)}`,
      impl.where,
    );
    const surface = [...impl.generics, ...impl.traitTokens, ...impl.selfTokens, ...impl.where];
    const isTrait = impl.traitTokens.length > 0;
    if (isTrait) lines.push(this.line(header, surface, module));
    for (const member of impl.members) {
      if (isTrait) {
        if (member.kind === "type") {
          lines.push(this.line(`${header} :: ${typeAliasLine(member)}`, [...member.generics, ...member.target], module));
        } else if (member.kind === "const") {
          lines.push(this.line(`${header} :: ${constLine(member)}`, member.type, module));
        }
        continue;
      }
      if (member.vis !== "pub") continue;
      if (member.kind === "fn") {
        const mustUse = member.attrs.mustUse ? "#[must_use] " : "";
        lines.push(this.line(`${header} :: ${mustUse}${fnSignature(member)}`, [...surface, ...surfaceOfFn(member)], module));
      } else if (member.kind === "const") {
        lines.push(this.line(`${header} :: ${constLine(member)}`, [...surface, ...member.type], module));
      } else if (member.kind === "type") {
        lines.push(this.line(`${header} :: ${typeAliasLine(member)}`, [...surface, ...member.target], module));
      }
    }
  }
}

// ------------------------------------------------------------------------------------------
// Inventário
// ------------------------------------------------------------------------------------------

function collectExports(resolver, describer, module, prefix, exported, errors, seen = new Set()) {
  if (seen.has(module)) return;
  seen.add(module);
  const key = prefix.join("::");
  exported.set(key, { kind: "module", lines: [{ text: prefix.length === 1 ? `crate ${prefix[0]}` : `mod ${prefix.at(-1)}`, borrows: [] }] });
  const place = (name, def) => {
    const itemKey = `${key}::${name}`;
    if (def.kind === "module") {
      collectExports(resolver, describer, def.module, [...prefix, name], exported, errors, seen);
    } else if (def.kind === "item") {
      try {
        exported.set(itemKey, { kind: "item", lines: describer.describeItem(name, def) });
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        errors.push(error.message);
      }
    } else if (def.kind === "external") {
      const tokens = def.path.split("::").flatMap((segment, index) => [
        ...(index > 0 ? [{ k: "p", t: "::", ws: false, line: 0 }] : []),
        { k: "id", t: segment, ws: false, line: 0 },
      ]);
      exported.set(itemKey, { kind: "item", lines: [describer.line(`use ${def.path}`, tokens, module)] });
    } else {
      errors.push(`${prefix.join("::")}: unresolved re-export ${name} (${def.reason ?? "unknown"})`);
    }
  };
  for (const item of module.items) if (item.vis === "pub") place(item.name, { kind: "item", module, item });
  for (const binding of module.uses) {
    if (binding.vis !== "pub") continue;
    if (binding.glob) {
      const target = resolver.resolve(module, binding.segments, false);
      if (target.kind !== "module") {
        errors.push(`${prefix.join("::")}: pub use ${binding.segments.join("::")}::* is not supported (only local modules can be globbed)`);
        continue;
      }
      for (const item of target.module.items) if (item.vis === "pub") place(item.name, { kind: "item", module: target.module, item });
      continue;
    }
    const def = resolver.resolve(module, binding.segments, true);
    if (binding.name === "_") continue;
    if (def.kind === "item" && def.item.name !== binding.name) {
      errors.push(`${prefix.join("::")}: renaming re-exports (${def.item.name} as ${binding.name}) are not supported in the facade`);
      continue;
    }
    place(binding.name, def);
  }
  for (const child of module.children.values()) {
    if (child.vis === "pub") collectExports(resolver, describer, child, [...prefix, child.name], exported, errors, seen);
  }
}

// Módulo da fachada a que um caminho exportado pertence: `crate::math::Vec3` -> `math`.
function facadeModuleOf(itemKey) {
  const segments = itemKey.split("::").slice(1);
  if (segments[0] === undefined) return ROOT_MODULE;
  const parents = segments.slice(0, -1);
  return parents.length === 0 ? ROOT_MODULE : parents.join("::");
}

export function buildInventory(root = workspaceRoot, facade = FACADE_CRATE) {
  const errors = [];
  const workspace = new Workspace(root);
  workspace.load();
  errors.push(...workspace.errors);
  const facadeModel = workspace.crates.get(facade);
  if (!facadeModel) {
    errors.push(`${facade}: facade crate is not a workspace member`);
    return { errors, items: {}, borrows: {}, leaks: [] };
  }
  for (const model of workspace.crates.values()) {
    try {
      workspace.parseCrate(model);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      errors.push(error.message);
    }
  }
  if (errors.length > 0 || !facadeModel.root) {
    if (!facadeModel.root && errors.length === 0) errors.push(`${facade}: src/lib.rs is missing`);
    return { errors, items: {}, borrows: {}, leaks: [] };
  }

  const resolver = new Resolver(workspace);
  const describer = new Describer(workspace, resolver);
  const exported = new Map();
  try {
    collectExports(resolver, describer, facadeModel.root, [facadeModel.ident], exported, errors);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    errors.push(error.message);
  }

  const items = {};
  const leaks = [];
  for (const key of [...exported.keys()].sort()) {
    const entry = exported.get(key);
    const [first, ...rest] = entry.lines;
    const members = rest.map((line) => line.text);
    members.sort();
    items[key] = [first.text, ...members];
    for (const line of entry.lines) {
      for (const borrow of line.borrows) {
        leaks.push({ key, module: facadeModuleOf(key), family: borrow.family, path: borrow.path, line: line.text });
      }
    }
  }
  const borrows = {};
  for (const leak of leaks) {
    borrows[leak.family] ??= new Set();
    borrows[leak.family].add(leak.module);
  }
  const sorted = {};
  for (const family of Object.keys(borrows).sort()) sorted[family] = [...borrows[family]].sort();
  return { errors, items, borrows: sorted, leaks };
}

// DEPP-001: nenhum tipo de terceiros na fachada fora dos empréstimos registrados.
export function checkBorrows(inventory, registry = REGISTERED_FACADE_BORROWS) {
  const errors = [];
  const registered = new Map(registry.map((entry) => [`${entry.crate}\u0000${entry.module}`, entry]));
  for (const entry of registry) {
    if (FORBIDDEN_FACADE_CRATES.includes(entry.crate)) {
      errors.push(`DEPP-001 ${entry.crate} may never be registered as a facade borrow`);
    }
    if (!entry.phase || !entry.reason) errors.push(`DEPP-001 registered borrow ${entry.crate} in ${entry.module} needs a phase and a reason`);
  }
  const reported = new Set();
  const used = new Set();
  for (const leak of inventory.leaks) {
    const id = `${leak.family}\u0000${leak.module}\u0000${leak.key}\u0000${leak.path}`;
    if (FORBIDDEN_FACADE_CRATES.includes(leak.family)) {
      if (!reported.has(id)) {
        reported.add(id);
        errors.push(`DEPP-001 ${leak.path} appears in the public surface of ${leak.key}; ${leak.family} is banned from the facade without exception`);
      }
      continue;
    }
    const entry = registered.get(`${leak.family}\u0000${leak.module}`);
    if (!entry) {
      if (!reported.has(id)) {
        reported.add(id);
        errors.push(
          `DEPP-001 ${leak.path} appears in the public surface of ${leak.key} but ${leak.family} is not registered for module ${leak.module} (REGISTERED_FACADE_BORROWS)`,
        );
      }
      continue;
    }
    used.add(`${leak.family}\u0000${leak.module}`);
  }
  for (const entry of registry) {
    if (!used.has(`${entry.crate}\u0000${entry.module}`)) {
      errors.push(`DEPP-001 stale registered borrow: ${entry.crate} no longer appears in module ${entry.module}; remove it from REGISTERED_FACADE_BORROWS`);
    }
  }
  return errors;
}

// ------------------------------------------------------------------------------------------
// Fixture e diff
// ------------------------------------------------------------------------------------------

export function renderFixture(inventory, facade = FACADE_CRATE) {
  return `${JSON.stringify({ schema: FIXTURE_SCHEMA, facade, borrows: inventory.borrows, items: inventory.items }, null, 2)}\n`;
}

function sameList(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function diffInventory(expected, actual) {
  const lines = [];
  const keys = [...new Set([...Object.keys(expected.items ?? {}), ...Object.keys(actual.items ?? {})])].sort();
  for (const key of keys) {
    const before = expected.items?.[key];
    const after = actual.items?.[key];
    if (before === undefined) {
      lines.push(`+ ${key}`, ...after.map((line) => `    + ${line}`));
    } else if (after === undefined) {
      lines.push(`- ${key}`, ...before.map((line) => `    - ${line}`));
    } else if (!sameList(before, after)) {
      lines.push(`~ ${key}`);
      for (const line of before) if (!after.includes(line)) lines.push(`    - ${line}`);
      for (const line of after) if (!before.includes(line)) lines.push(`    + ${line}`);
      if (before.length === after.length && before.every((line) => after.includes(line))) lines.push("    ~ order of members changed");
    }
  }
  const borrowKeys = [...new Set([...Object.keys(expected.borrows ?? {}), ...Object.keys(actual.borrows ?? {})])].sort();
  for (const key of borrowKeys) {
    const before = expected.borrows?.[key] ?? [];
    const after = actual.borrows?.[key] ?? [];
    if (!sameList(before, after)) {
      lines.push(`~ borrows ${key}: [${before.join(", ")}] -> [${after.join(", ")}]`);
    }
  }
  return lines;
}

export function verifyPrometheusApi(options = {}) {
  const root = options.root ?? workspaceRoot;
  const facade = options.facade ?? FACADE_CRATE;
  const fixturePath = options.fixture ?? path.join(root, FIXTURE_RELATIVE);
  const registry = options.registry ?? REGISTERED_FACADE_BORROWS;
  const write = options.write ?? false;
  const result = { errors: [], diff: [], written: false, items: 0 };

  const inventory = buildInventory(root, facade);
  result.errors.push(...inventory.errors);
  if (inventory.errors.length === 0) result.errors.push(...checkBorrows(inventory, registry));
  result.items = Object.keys(inventory.items).length;
  if (result.errors.length > 0) return result;

  if (write) {
    mkdirSync(path.dirname(fixturePath), { recursive: true });
    writeFileSync(fixturePath, renderFixture(inventory, facade));
    result.written = true;
    return result;
  }

  if (!existsSync(fixturePath)) {
    result.errors.push(`${display(fixturePath)}: public API fixture is missing; review the surface and generate it with --write`);
    return result;
  }
  let expected;
  try {
    expected = JSON.parse(readFileSync(fixturePath, "utf8"));
  } catch (error) {
    result.errors.push(`${display(fixturePath)}: public API fixture is not valid JSON (${error.message})`);
    return result;
  }
  if (expected.schema !== FIXTURE_SCHEMA) {
    result.errors.push(`${display(fixturePath)}: unknown fixture schema ${JSON.stringify(expected.schema)}; expected ${FIXTURE_SCHEMA}`);
    return result;
  }
  result.diff = diffInventory(expected, inventory);
  if (result.diff.length > 0) {
    result.errors.push(
      "API-1 the public surface of the facade differs from fixtures/public-api-v1.json; review the diff and, if the change is deliberate, regenerate with: node scripts/verify/verify_prometheus_api.js --write",
    );
  }
  return result;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const unknown = args.filter((argument) => argument !== "--write");
  if (unknown.length > 0) {
    console.error(`unknown argument ${unknown.join(" ")}; usage: verify_prometheus_api.js [--write]`);
    process.exitCode = 2;
  } else {
    const write = args.includes("--write");
    const result = verifyPrometheusApi({ write });
    if (result.errors.length > 0) {
      console.error(`PROMETHEUS public API check failed with ${result.errors.length} finding(s):`);
      for (const error of result.errors) console.error(`- ${error}`);
      for (const line of result.diff) console.error(`  ${line}`);
      process.exitCode = 1;
    } else if (result.written) {
      console.log(`PROMETHEUS public API fixture written (${result.items} entries): ${display(path.join(workspaceRoot, FIXTURE_RELATIVE))}`);
    } else {
      console.log(`PROMETHEUS public API verified (${result.items} entries)`);
    }
  }
}
