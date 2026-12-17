// Verifica as fronteiras mecânicas do workspace PROMETHEUS.
//
// Regras (ver docs/specifications/prometheus/ARCHITECTURE.md):
//   PX-L01  todo membro vive em crates/<camada>/<crate> ou apps/<crate>;
//   PX-L02  o diretório do crate tem o nome do pacote;
//   PX-L03  dependência interna só aponta para camada menor ou igual;
//   PX-L04  apenas apps/ pode depender de `brain-engine`;
//   PX-L05  nenhuma dependência git, nem path fora do repositório — em membros,
//           [workspace.dependencies], [patch], [replace] ou .cargo/config;
//   PX-L06  todo crate herda os lints do workspace (a dívida registrada está vazia);
//   PX-L07  todo crate proíbe `unsafe`;
//   PX-L08  crates de motor não carregam vocabulário de produto/anatomia.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const workspaceRoot = path.join(repositoryRoot, "prometheus");

export const LAYERS = Object.freeze({
  foundation: 0,
  substrate: 1,
  gpu: 2,
  presentation: 3,
  facade: 4,
  apps: 5,
});

// Dívida de lints aberta em PX-0 e fechada no corte PX-0.2: todo crate herda os
// lints do workspace. A lista permanece vazia; o mecanismo (PX-L06) continua
// recusando qualquer crate sem `[lints] workspace = true`. Um crate novo nunca
// entra nesta lista.
export const LINT_DEBT = Object.freeze(new Set());

const DOMAIN_VOCABULARY =
  /\b(?:brain|c[oó]rtex|cortical|neur\w*|sinap\w*|synap\w*|anat[oô]mi\w*|thalam\w*|t[aá]lamo|kandel)\b/iu;

function parseMembers(manifest) {
  const block = manifest.match(/^\s*members\s*=\s*\[([\s\S]*?)\]/mu);
  if (!block) return [];
  return [...block[1].matchAll(/"([^"]+)"/gu)].map((match) => match[1]);
}

const MEMBER_SECTION = /^(?:target\..+\.)?(dependencies|dev-dependencies|build-dependencies)$/u;
const MEMBER_TABLE = /^(?:target\..+\.)?(dependencies|dev-dependencies|build-dependencies)\.("[^"]+"|[A-Za-z0-9_-]+)$/u;
// Seções do manifesto do workspace que também decidem de onde vem o código.
const SOURCE_SECTION = /^(workspace\.dependencies|patch\.(?:"[^"]+"|[A-Za-z0-9_-]+)|replace)$/u;
const SOURCE_TABLE =
  /^(workspace\.dependencies|patch\.(?:"[^"]+"|[A-Za-z0-9_-]+)|replace)\.("[^"]+"|[A-Za-z0-9_:@.+-]+)$/u;

function unquote(key) {
  return key.replace(/^"(.*)"$/u, "$1");
}

// Lê dependências nas três formas do Cargo — `nome = spec`, chaves pontuadas
// `nome.campo = valor` e tabelas `[seção.nome]` — e ignora as seções `[[...]]`
// (bench, bin, test, example), cujas chaves não são dependências.
function collect(source, classify) {
  const result = { name: null, lintsWorkspace: false, dependencies: [] };
  const entries = new Map();
  const entry = (kind, name) => {
    const key = `${kind}\u0000${name}`;
    if (!entries.has(key)) entries.set(key, { kind, name, spec: "" });
    return entries.get(key);
  };
  let plain = "";
  let section = null;
  let table = null;
  for (const rawLine of source.split(/\r?\n/u)) {
    const line = rawLine.replace(/(?:^|\s)#.*$/u, "").trim();
    if (!line) continue;
    if (/^\[\[[^\]]+\]\]$/u.test(line)) {
      plain = "__array__";
      section = null;
      table = null;
      continue;
    }
    const header = line.match(/^\[([^\]]+)\]$/u);
    if (header) {
      plain = header[1].trim();
      const classified = classify(plain);
      section = classified.section ?? null;
      table = classified.table ? entry(classified.table.kind, classified.table.name) : null;
      continue;
    }
    if (table) {
      table.spec += ` ${line}`;
    } else if (section) {
      const dotted = line.match(/^("[^"]+"|[A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\s*=\s*(.+)$/u);
      const simple = line.match(/^("[^"]+"|[A-Za-z0-9_-]+)\s*=\s*(.+)$/u);
      if (dotted) entry(section, unquote(dotted[1])).spec += ` ${dotted[2]} = ${dotted[3]}`;
      else if (simple) entry(section, unquote(simple[1])).spec += ` ${simple[2]}`;
    } else if (plain === "package") {
      const name = line.match(/^name\s*=\s*"([^"]+)"/u);
      if (name) result.name = name[1];
    } else if (plain === "lints") {
      if (/^workspace\s*=\s*true$/u.test(line)) result.lintsWorkspace = true;
    }
  }
  result.dependencies = [...entries.values()].map((dependency) => {
    const spec = dependency.spec.trim();
    const renamed = spec.match(/\bpackage\s*=\s*"([^"]+)"/u);
    return { ...dependency, spec, package: renamed ? renamed[1] : dependency.name };
  });
  return result;
}

export function parseManifest(source) {
  return collect(source, (name) => {
    const table = name.match(MEMBER_TABLE);
    if (table) return { table: { kind: table[1], name: unquote(table[2]) } };
    const section = name.match(MEMBER_SECTION);
    return section ? { section: section[1] } : {};
  });
}

// Entradas de `[workspace.dependencies]`, `[patch.*]` e `[replace]`.
export function parseWorkspaceSources(source) {
  return collect(source, (name) => {
    const table = name.match(SOURCE_TABLE);
    if (table) return { table: { kind: table[1], name: unquote(table[2]) } };
    const section = name.match(SOURCE_SECTION);
    return section ? { section: section[1] } : {};
  }).dependencies;
}

function checkSource(dependency, base, where, fail) {
  if (/\bgit\s*=/u.test(dependency.spec)) {
    fail(where, `PX-L05 git dependency ${dependency.name} points outside the repository`);
  }
  const pathSpec = dependency.spec.match(/\bpath\s*=\s*(?:"([^"]+)"|'([^']+)')/u);
  if (pathSpec) {
    const target = path.resolve(base, pathSpec[1] ?? pathSpec[2]);
    if (!insideRepository(target)) {
      fail(where, `PX-L05 path dependency ${dependency.name} leaves the repository`);
    }
  }
}

function locate(member) {
  const parts = member.split("/");
  if (parts.length === 2 && parts[0] === "apps") return { layer: "apps", directory: parts[1] };
  if (parts.length === 3 && parts[0] === "crates" && parts[1] in LAYERS && parts[1] !== "apps") {
    return { layer: parts[1], directory: parts[2] };
  }
  return null;
}

function listRustFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "target") files.push(...listRustFiles(full));
    } else if (entry.isFile() && /\.(?:rs|wgsl)$/u.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function insideRepository(candidate) {
  const relative = path.relative(repositoryRoot, candidate);
  return relative && !relative.startsWith("..") && !path.isAbsolute(relative);
}

export function verifyPrometheusLayers(root = workspaceRoot) {
  const errors = [];
  const fail = (where, message) => errors.push(`${where}: ${message}`);
  const workspaceManifest = path.join(root, "Cargo.toml");
  if (!existsSync(workspaceManifest)) {
    return [`${workspaceManifest}: workspace manifest is missing`];
  }

  const workspaceSource = readFileSync(workspaceManifest, "utf8");
  const members = parseMembers(workspaceSource);
  if (members.length === 0) fail(workspaceManifest, "workspace declares no members");

  // Membros herdam `{ workspace = true }`; a origem real (path/git) e o nome
  // real do pacote ficam no manifesto do workspace, em patch ou em replace.
  const workspaceDependencies = new Map();
  for (const source of parseWorkspaceSources(workspaceSource)) {
    checkSource(source, root, `prometheus/Cargo.toml [${source.kind}]`, fail);
    if (source.kind === "workspace.dependencies") workspaceDependencies.set(source.name, source);
  }
  // Configuração do Cargo pode redirecionar fontes sem tocar em manifesto.
  for (const directory of [root, repositoryRoot]) {
    for (const file of ["config.toml", "config"]) {
      const config = path.join(directory, ".cargo", file);
      if (existsSync(config) && /^\s*(?:paths\s*=|\[patch\b|\[source\b)/mu.test(readFileSync(config, "utf8"))) {
        fail(
          path.relative(repositoryRoot, config).replaceAll("\\", "/"),
          "PX-L05 cargo config must not redirect sources",
        );
      }
    }
  }

  const crates = new Map();
  for (const member of members) {
    const where = `prometheus/${member}`;
    const location = locate(member);
    if (!location) {
      fail(where, "PX-L01 member must live in crates/<layer>/<crate> or apps/<crate>");
      continue;
    }
    const manifestPath = path.join(root, member, "Cargo.toml");
    if (!existsSync(manifestPath)) {
      fail(where, "member manifest is missing");
      continue;
    }
    const manifest = parseManifest(readFileSync(manifestPath, "utf8"));
    if (manifest.name !== location.directory) {
      fail(where, `PX-L02 package name ${manifest.name} must match directory ${location.directory}`);
    }
    crates.set(manifest.name, { ...location, member, manifest, where });
  }

  for (const [name, crate] of crates) {
    const rank = LAYERS[crate.layer];
    for (const dependency of crate.manifest.dependencies) {
      checkSource(dependency, path.join(root, crate.member), crate.where, fail);
      const inherited = /\bworkspace\s*=\s*true\b/u.test(dependency.spec)
        ? workspaceDependencies.get(dependency.name)
        : undefined;
      // Um `package = "..."` local vence o do workspace, que vence a chave.
      const ownRename = /\bpackage\s*=/u.test(dependency.spec);
      const packageName = ownRename ? dependency.package : (inherited?.package ?? dependency.name);
      if (packageName === "brain-engine" && crate.layer !== "apps") {
        fail(crate.where, "PX-L04 only apps/ may link brain-engine");
      }
      const internal = crates.get(packageName);
      if (internal && LAYERS[internal.layer] > rank) {
        fail(
          crate.where,
          `PX-L03 ${dependency.kind} on ${packageName} (${internal.layer}) points above ${crate.layer}`,
        );
      }
    }

    if (!crate.manifest.lintsWorkspace && !LINT_DEBT.has(name)) {
      fail(crate.where, "PX-L06 crate must declare [lints] workspace = true");
    }
    if (crate.manifest.lintsWorkspace && LINT_DEBT.has(name)) {
      fail(crate.where, "PX-L06 debt is closed; remove the crate from LINT_DEBT");
    }

    const crateRoot = path.join(root, crate.member);
    const sources = existsSync(path.join(crateRoot, "src")) ? listRustFiles(path.join(crateRoot, "src")) : [];
    const entry = ["lib.rs", "main.rs"].map((file) => path.join(crateRoot, "src", file)).find(existsSync);
    // Herdar os lints do workspace já impõe `unsafe_code = "forbid"`.
    const forbidsUnsafe =
      crate.manifest.lintsWorkspace ||
      (entry !== undefined && /#!\[forbid\(unsafe_code\)\]/u.test(readFileSync(entry, "utf8")));
    if (!forbidsUnsafe) {
      fail(crate.where, "PX-L07 crate must forbid unsafe (workspace lints or #![forbid(unsafe_code)])");
    }

    if (crate.layer !== "apps") {
      const scanned = [...sources];
      for (const extra of ["tests", "benches", "examples"]) {
        const directory = path.join(crateRoot, extra);
        if (existsSync(directory) && statSync(directory).isDirectory()) scanned.push(...listRustFiles(directory));
      }
      for (const file of scanned) {
        const lines = readFileSync(file, "utf8").split(/\r?\n/u);
        lines.forEach((line, index) => {
          if (DOMAIN_VOCABULARY.test(line)) {
            fail(
              `${path.relative(repositoryRoot, file).replaceAll("\\", "/")}:${index + 1}`,
              "PX-L08 engine crates must stay product-agnostic",
            );
          }
        });
      }
    }
  }

  const shaders = path.join(root, "shaders");
  if (existsSync(shaders)) {
    for (const file of listRustFiles(shaders)) {
      if (DOMAIN_VOCABULARY.test(readFileSync(file, "utf8"))) {
        fail(path.relative(repositoryRoot, file).replaceAll("\\", "/"), "PX-L08 shaders must stay product-agnostic");
      }
    }
  }

  return errors;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const errors = verifyPrometheusLayers();
  if (errors.length > 0) {
    console.error(`PROMETHEUS layer policy failed with ${errors.length} finding(s):`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("PROMETHEUS layer policy verified");
  }
}
