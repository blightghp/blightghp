import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  FORBIDDEN_FACADE_CRATES,
  KNOWN_EXTERNAL_CRATES,
  REGISTERED_FACADE_BORROWS,
  buildInventory,
  checkBorrows,
  parseFeatures,
  printTokens,
  tokenize,
  verifyPrometheusApi,
} from "./verify_prometheus_api.js";

const roots = [];
const script = fileURLToPath(new URL("./verify_prometheus_api.js", import.meta.url));

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function manifest(name, { dependencies = {}, features = null } = {}) {
  const deps = Object.entries(dependencies)
    .map(([key, spec]) => `${key} = ${spec}`)
    .join("\n");
  const table = features ? `\n[features]\n${features}\n` : "";
  return `[package]\nname = "${name}"\n${table}\n[dependencies]\n${deps}\n`;
}

// Cria um workspace sintético em tmp: { "crates/x/y": { manifest, files: { "src/lib.rs": "..." } } }.
function workspace(crates) {
  const root = mkdtempSync(path.join(os.tmpdir(), "prometheus-api-"));
  roots.push(root);
  writeFileSync(
    path.join(root, "Cargo.toml"),
    `[workspace]\nmembers = [\n${Object.keys(crates)
      .map((member) => `  "${member}",`)
      .join("\n")}\n]\n`,
  );
  for (const [member, crate] of Object.entries(crates)) {
    mkdirSync(path.join(root, member), { recursive: true });
    writeFileSync(path.join(root, member, "Cargo.toml"), crate.manifest);
    for (const [file, text] of Object.entries(crate.files)) {
      mkdirSync(path.dirname(path.join(root, member, file)), { recursive: true });
      writeFileSync(path.join(root, member, file), text);
    }
  }
  return root;
}

const MATH_MEMBER = "crates/foundation/prometheus-math";
const CORE_MEMBER = "crates/facade/prometheus-core";

const MATH_LIB = `#![forbid(unsafe_code)]
use bytemuck::{Pod, Zeroable};

pub const EPSILON: f32 = 1.0e-6;

#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Pod, Zeroable)]
pub struct Vec3(glam::Vec3);

impl Vec3 {
    pub const ZERO: Self = Self(glam::Vec3::ZERO);

    #[must_use]
    pub const fn new(x: f32, y: f32, z: f32) -> Self {
        Self(glam::Vec3::new(x, y, z))
    }

    pub fn length(self) -> f32 {
        self.0.length()
    }

    fn hidden(self) {}
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Aabb {
    pub min: Vec3,
    pub max: Vec3,
    scratch: u8,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_works() {
        let _ = glam::Vec3::ZERO;
    }
}
`;

const CORE_LIB = `pub mod math {
    pub use prometheus_math::{Aabb, Vec3, EPSILON};
}

pub const ENGINE_NAME: &str = "TEST";
`;

const BYTEMUCK_IN_MATH = [{ crate: "bytemuck", module: "math", phase: "PX-2", reason: "derives Pod and Zeroable" }];

function baseCrates(overrides = {}) {
  return {
    [MATH_MEMBER]: {
      manifest: manifest("prometheus-math", {
        dependencies: { glam: '"0.33"', bytemuck: '"1"' },
        features: 'default = []\nlegacy-glam-deref = []',
      }),
      files: { "src/lib.rs": MATH_LIB, ...(overrides.mathFiles ?? {}) },
      ...(overrides.math ?? {}),
    },
    [CORE_MEMBER]: {
      manifest: manifest("prometheus-core", {
        dependencies: { "prometheus-math": '{ path = "../../foundation/prometheus-math" }', ...(overrides.coreDeps ?? {}) },
      }),
      files: { "src/lib.rs": overrides.coreLib ?? CORE_LIB, ...(overrides.coreFiles ?? {}) },
    },
  };
}

function check(root, options = {}) {
  return verifyPrometheusApi({
    root,
    fixture: path.join(root, "fixtures", "public-api-v1.json"),
    registry: BYTEMUCK_IN_MATH,
    ...options,
  });
}

describe("tokenize", () => {
  it("separates lifetimes from character literals and drops comments", () => {
    const { tokens } = tokenize("fn f<'a>(x: &'a u8) -> char { 'x' } /* a /* nested */ b */ // tail\n");
    expect(tokens.filter((token) => token.k === "lt").map((token) => token.t)).toEqual(["'a", "'a"]);
    expect(tokens.filter((token) => token.k === "chr").map((token) => token.t)).toEqual(["'x'"]);
    expect(tokens.some((token) => token.t === "nested" || token.t === "tail")).toBe(false);
  });

  it("reads raw strings, byte strings, number suffixes and the multi-character punctuation it needs", () => {
    const { tokens } = tokenize('const A: &[u8] = br#"a"b"#; const B: f32 = 1.0e-6; const C: u32 = 0xFF_u32; fn f() -> u8 { 0..=9; 1..2 }');
    expect(tokens.filter((token) => token.k === "str").map((token) => token.t)).toEqual(['br#"a"b"#']);
    expect(tokens.filter((token) => token.k === "num").map((token) => token.t)).toEqual(["1.0e-6", "0xFF_u32", "0", "9", "1", "2"]);
    expect(tokens.filter((token) => token.k === "p" && token.t.length > 1).map((token) => token.t)).toEqual(["->", "..=", ".."]);
  });

  it("keeps closing angle brackets separate so nested generics balance", () => {
    const { tokens } = tokenize("type A = Vec<Vec<u8>>;");
    expect(tokens.filter((token) => token.t === ">")).toHaveLength(2);
  });

  it("rejects unbalanced delimiters", () => {
    expect(() => tokenize("fn f( {", "x.rs")).toThrow();
    expect(() => tokenize("fn f() }", "x.rs")).toThrow();
  });

  it("prints a canonical text independent of line breaks and trailing commas", () => {
    const wide = tokenize("fn f(\n    a: Vec<u8>,\n    b: &'a str,\n)").tokens;
    const open = wide.findIndex((token) => token.t === "(");
    const close = wide.findIndex((token) => token.t === ")");
    expect(printTokens(wide.slice(open + 1, close))).toBe("a: Vec<u8>, b: &'a str");
  });
});

describe("parseFeatures", () => {
  it("reads single-line and multi-line feature lists", () => {
    const features = parseFeatures('[package]\nname = "x"\n\n[features]\ndefault = []\nlegacy = [\n  "a",\n  "b",\n]\n\n[dependencies]\n');
    expect(features.get("default")).toEqual([]);
    expect(features.get("legacy")).toEqual(["a", "b"]);
  });
});

describe("buildInventory", () => {
  it("extracts the canonical surface, hides private members and skips test code", () => {
    const inventory = buildInventory(workspace(baseCrates()));
    expect(inventory.errors).toEqual([]);
    expect(Object.keys(inventory.items)).toEqual([
      "prometheus_core",
      "prometheus_core::ENGINE_NAME",
      "prometheus_core::math",
      "prometheus_core::math::Aabb",
      "prometheus_core::math::EPSILON",
      "prometheus_core::math::Vec3",
    ]);
    expect(inventory.items["prometheus_core::ENGINE_NAME"]).toEqual(['const ENGINE_NAME: &str = "TEST"']);
    expect(inventory.items["prometheus_core::math::EPSILON"]).toEqual(["const EPSILON: f32 = 1.0e-6"]);
    expect(inventory.items["prometheus_core::math::Aabb"]).toEqual([
      "#[derive(Debug, Clone, Copy, PartialEq)] struct Aabb { pub min: Vec3, pub max: Vec3, .. }",
    ]);
    expect(inventory.items["prometheus_core::math::Vec3"]).toEqual([
      "#[derive(Clone, Copy, Debug, PartialEq, Pod, Zeroable)] #[repr(transparent)] struct Vec3(_)",
      "impl Vec3 :: #[must_use] const fn new(x: f32, y: f32, z: f32) -> Self",
      "impl Vec3 :: const ZERO: Self",
      "impl Vec3 :: fn length(self) -> f32",
    ]);
  });

  it("reports the borrowed crates per facade module", () => {
    const inventory = buildInventory(workspace(baseCrates()));
    expect(inventory.borrows).toEqual({ bytemuck: ["math"] });
  });

  it("does not expose the backing type of private fields, private items or test modules", () => {
    const text = JSON.stringify(buildInventory(workspace(baseCrates())).items);
    expect(text).not.toContain("glam");
    expect(text).not.toContain("hidden");
    expect(text).not.toContain("it_works");
  });

  it("follows mod declarations into files and nested directories", () => {
    const root = workspace(
      baseCrates({
        mathFiles: {
          "src/lib.rs": "pub mod shapes;\npub use shapes::round::Circle;\npub struct Anchor;\n",
          "src/shapes.rs": "pub mod round;\npub struct Square { pub side: f32 }\n",
          "src/shapes/round.rs": "pub struct Circle { pub radius: f32 }\n",
        },
        coreLib: "pub mod math {\n    pub use prometheus_math::{Anchor, Circle};\n    pub use prometheus_math::shapes;\n}\n",
      }),
    );
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    expect(inventory.items["prometheus_core::math::Circle"]).toEqual(["struct Circle { pub radius: f32 }"]);
    expect(inventory.items["prometheus_core::math::shapes::Square"]).toEqual(["struct Square { pub side: f32 }"]);
    expect(inventory.items["prometheus_core::math::shapes::round::Circle"]).toEqual(["struct Circle { pub radius: f32 }"]);
  });

  it("lists traits with supertraits and default methods, and enums with payloads", () => {
    const lib = `pub trait Source: Send + 'static {
    type Item;
    const LIMIT: usize;
    fn next_item(&mut self) -> Option<Self::Item>;
    fn reset(&mut self) {}
}
#[repr(u8)]
#[non_exhaustive]
pub enum Event { Idle = 0, Moved(u32, u32), Named { id: u64 } }
`;
    const root = workspace(
      baseCrates({ mathFiles: { "src/lib.rs": lib }, coreLib: "pub mod math { pub use prometheus_math::{Event, Source}; }\n" }),
    );
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    expect(inventory.items["prometheus_core::math::Source"]).toEqual([
      "trait Source: Send + 'static",
      "trait Source :: const LIMIT: usize",
      "trait Source :: fn next_item(&mut self) -> Option<Self::Item>",
      "trait Source :: fn reset(&mut self) { .. }",
      "trait Source :: type Item",
    ]);
    expect(inventory.items["prometheus_core::math::Event"]).toEqual([
      "#[repr(u8)] #[non_exhaustive] enum Event { Idle = 0, Moved(u32, u32), Named { id: u64 } }",
    ]);
  });

  it("lists trait impls with associated types, generic impls and where clauses", () => {
    const lib = `use core::ops::Add;
#[derive(Clone, Copy)]
pub struct Meters(pub f32);
impl Add for Meters { type Output = Meters; fn add(self, rhs: Meters) -> Meters { Meters(self.0 + rhs.0) } }
pub struct Handle<S: Copy> { state: S }
impl<S: Copy> Handle<S> { pub fn state(&self) -> S where S: Send { self.state } }
`;
    const root = workspace(
      baseCrates({ mathFiles: { "src/lib.rs": lib }, coreLib: "pub mod math { pub use prometheus_math::{Handle, Meters}; }\n" }),
    );
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    expect(inventory.items["prometheus_core::math::Meters"]).toEqual([
      "#[derive(Clone, Copy)] struct Meters(pub f32)",
      "impl Add for Meters",
      "impl Add for Meters :: type Output = Meters",
    ]);
    expect(inventory.items["prometheus_core::math::Handle"]).toEqual([
      "struct Handle<S: Copy> { .. }",
      "impl<S: Copy> Handle<S> :: fn state(&self) -> S where S: Send",
    ]);
  });

  it("hides restricted items and impls of private (sealed) traits", () => {
    const lib = `mod seal { pub trait Sealed {} }
pub trait State: seal::Sealed {}
pub struct Open;
impl seal::Sealed for Open {}
impl State for Open {}
pub(crate) struct Internal;
pub struct Wrapper { pub(crate) inner: u8, pub shown: u8 }
`;
    const root = workspace(
      baseCrates({ mathFiles: { "src/lib.rs": lib }, coreLib: "pub mod math { pub use prometheus_math::{Open, State, Wrapper}; }\n" }),
    );
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    expect(inventory.items["prometheus_core::math::State"]).toEqual(["trait State: seal::Sealed"]);
    expect(inventory.items["prometheus_core::math::Open"]).toEqual(["struct Open;", "impl State for Open"]);
    expect(inventory.items["prometheus_core::math::Wrapper"]).toEqual(["struct Wrapper { pub shown: u8, .. }"]);
  });

  it("rejects a re-export of something that does not exist", () => {
    const inventory = buildInventory(workspace(baseCrates({ coreLib: "pub mod math { pub use prometheus_math::Missing; }\n" })));
    expect(inventory.errors.some((error) => /unresolved re-export Missing/u.test(error))).toBe(true);
  });

  it("rejects syntax it cannot interpret instead of ignoring it", () => {
    const cases = [
      ["macro_rules! make { () => {} }\nmake!();\n", /unsupported item syntax/u],
      ["#[path = \"other.rs\"]\nmod other;\n", /unsupported #\[path\]/u],
      ["#[cfg_attr(test, derive(Debug))]\npub struct A;\n", /unsupported cfg_attr/u],
      ["#[cfg(target_os = \"windows\")]\npub struct A;\n", /unsupported cfg predicate/u],
      ["extern \"C\" { fn c(); }\n", /extern block/u],
      ["pub union U { a: u8 }\n", /union/u],
      ["#[macro_export]\nmacro_rules! exported { () => {} }\n", /macro_export/u],
    ];
    for (const [source, pattern] of cases) {
      const inventory = buildInventory(workspace(baseCrates({ mathFiles: { "src/lib.rs": source } })));
      expect(inventory.errors.some((error) => pattern.test(error))).toBe(true);
    }
  });
});

describe("DEPP-001 · tipos de terceiros na fachada", () => {
  const leakCases = [
    {
      name: "a public field",
      lib: "pub struct Bad { pub v: glam::Vec3 }\n",
      path: "glam::Vec3",
    },
    {
      name: "a parameter",
      lib: "pub fn f(v: glam::Vec2) {}\n",
      path: "glam::Vec2",
    },
    {
      name: "a return type behind generics",
      lib: "pub fn f() -> Option<Box<glam::Mat4>> { None }\n",
      path: "glam::Mat4",
    },
    {
      name: "a supertrait",
      lib: "pub trait T: glam::Foo {}\n",
      path: "glam::Foo",
    },
    {
      name: "a use alias",
      lib: "use glam::Vec3 as Inner;\npub fn f() -> Inner { loop {} }\n",
      path: "glam::Vec3",
    },
    {
      name: "a private type alias",
      lib: "type Inner = glam::Vec3;\npub fn f() -> Inner { loop {} }\n",
      path: "glam::Vec3",
    },
    {
      name: "an associated type of a trait impl",
      lib: "pub struct W;\nimpl core::ops::Deref for W { type Target = glam::Vec3; fn deref(&self) -> &glam::Vec3 { loop {} } }\n",
      path: "glam::Vec3",
    },
    {
      name: "a trait bound",
      lib: "pub fn f<T: glam::Foo>(t: T) {}\n",
      path: "glam::Foo",
    },
    {
      name: "a where clause",
      lib: "pub fn f<T>(t: T) where T: glam::Foo {}\n",
      path: "glam::Foo",
    },
    {
      name: "a const type",
      lib: "pub const V: glam::Vec3 = glam::Vec3::ZERO;\n",
      path: "glam::Vec3",
    },
  ];
  for (const { name, lib, path: leaked } of leakCases) {
    it(`bans glam in ${name}, even if someone registers it`, () => {
      const root = workspace(
        baseCrates({ mathFiles: { "src/lib.rs": lib }, coreLib: "pub mod math { pub use prometheus_math::*; }\n" }),
      );
      const registry = [{ crate: "glam", module: "math", phase: "PX-9", reason: "attempt" }];
      const inventory = buildInventory(root);
      expect(inventory.errors).toEqual([]);
      const errors = checkBorrows(inventory, registry);
      expect(errors.some((error) => error.includes(leaked) && /banned/u.test(error))).toBe(true);
      expect(errors.some((error) => /may never be registered/u.test(error))).toBe(true);
    });
  }

  it("fails when the facade glob-exports a leaking module", () => {
    const root = workspace(baseCrates({ mathFiles: { "src/lib.rs": "pub struct Bad { pub v: glam::Vec3 }\n" }, coreLib: "pub mod math { pub use prometheus_math::*; }\n" }));
    const result = check(root, { registry: [] });
    expect(result.errors.some((error) => /DEPP-001 glam::Vec3/u.test(error))).toBe(true);
  });

  it("accepts a registered borrow only in the module it was registered for", () => {
    const lib = "use wgpu::Device;\npub struct Context { pub device: Device }\n";
    const crates = {
      "crates/gpu/prometheus-gpu": {
        manifest: manifest("prometheus-gpu", { dependencies: { wgpu: '"30"' } }),
        files: { "src/lib.rs": lib },
      },
      [CORE_MEMBER]: {
        manifest: manifest("prometheus-core", { dependencies: { "prometheus-gpu": '{ path = "../../gpu/prometheus-gpu" }' } }),
        files: { "src/lib.rs": "pub mod gpu { pub use prometheus_gpu::Context; }\npub mod window { pub use prometheus_gpu::Context as Other; }\n" },
      },
    };
    // Renomear uma reexportação é recusado: o inventário descreve cada item por um único nome.
    const renamed = buildInventory(workspace(crates));
    expect(renamed.errors.some((error) => /renaming re-exports/u.test(error))).toBe(true);
    const gpuOnly = buildInventory(
      workspace({
        ...crates,
        [CORE_MEMBER]: { ...crates[CORE_MEMBER], files: { "src/lib.rs": "pub mod gpu { pub use prometheus_gpu::Context; }\n" } },
      }),
    );
    expect(gpuOnly.errors).toEqual([]);
    expect(gpuOnly.borrows).toEqual({ wgpu: ["gpu"] });
    expect(checkBorrows(gpuOnly, [{ crate: "wgpu", module: "gpu", phase: "PX-2", reason: "backend" }])).toEqual([]);
    const wrongModule = checkBorrows(gpuOnly, [{ crate: "wgpu", module: "window", phase: "PX-2", reason: "backend" }]);
    expect(wrongModule.some((error) => /wgpu is not registered for module gpu/u.test(error))).toBe(true);
    expect(wrongModule.some((error) => /stale registered borrow: wgpu no longer appears in module window/u.test(error))).toBe(true);
  });

  it("flags a stale registry entry and an incomplete one", () => {
    const inventory = buildInventory(workspace(baseCrates()));
    const stale = checkBorrows(inventory, [
      ...BYTEMUCK_IN_MATH,
      { crate: "blake3", module: "testkit", phase: "PX-2", reason: "no longer used" },
    ]);
    expect(stale.some((error) => /stale registered borrow: blake3/u.test(error))).toBe(true);
    const incomplete = checkBorrows(inventory, [{ crate: "bytemuck", module: "math" }]);
    expect(incomplete.some((error) => /needs a phase and a reason/u.test(error))).toBe(true);
  });

  it("treats a crate outside the policy list as unregistered, not as harmless", () => {
    const root = workspace(
      baseCrates({
        math: { manifest: manifest("prometheus-math", { dependencies: { glam: '"0.33"', bytemuck: '"1"', rand: '"0.9"' } }) },
        mathFiles: { "src/lib.rs": "pub fn roll(rng: &mut rand::rngs::StdRng) -> u32 { 0 }\n" },
        coreLib: "pub mod math { pub use prometheus_math::roll; }\n",
      }),
    );
    const result = check(root, { registry: [] });
    expect(result.errors.some((error) => /rand::rngs::StdRng/u.test(error) && /not registered/u.test(error))).toBe(true);
    expect(KNOWN_EXTERNAL_CRATES.includes("rand")).toBe(false);
  });

  it("follows a private alias defined in another module or in another workspace crate", () => {
    const sibling = workspace(
      baseCrates({
        mathFiles: { "src/lib.rs": "mod types { pub(crate) type Inner = glam::Vec3; }\nuse types::Inner;\npub fn f() -> Inner { loop {} }\n" },
        coreLib: "pub mod math { pub use prometheus_math::f; }\n",
      }),
    );
    expect(checkBorrows(buildInventory(sibling), []).some((error) => /glam::Vec3/u.test(error))).toBe(true);

    const crates = baseCrates({ mathFiles: { "src/lib.rs": "pub type Scalar3 = glam::Vec3;\n" } });
    crates["crates/gpu/prometheus-gpu"] = {
      manifest: manifest("prometheus-gpu", { dependencies: { "prometheus-math": '{ path = "../../foundation/prometheus-math" }' } }),
      files: { "src/lib.rs": "use prometheus_math::Scalar3;\npub fn eye() -> Scalar3 { loop {} }\n" },
    };
    crates[CORE_MEMBER] = {
      manifest: manifest("prometheus-core", {
        dependencies: {
          "prometheus-math": '{ path = "../../foundation/prometheus-math" }',
          "prometheus-gpu": '{ path = "../../gpu/prometheus-gpu" }',
        },
      }),
      files: { "src/lib.rs": "pub mod gpu { pub use prometheus_gpu::eye; }\n" },
    };
    const crossCrate = buildInventory(workspace(crates));
    expect(crossCrate.errors).toEqual([]);
    expect(checkBorrows(crossCrate, []).some((error) => /glam::Vec3/u.test(error) && /prometheus_core::gpu::eye/u.test(error))).toBe(true);
  });

  it("flags a path into a crate the manifest does not declare and the policy does not know", () => {
    const root = workspace(
      baseCrates({ mathFiles: { "src/lib.rs": "pub fn f(x: mystery::Thing) {}\n" }, coreLib: "pub mod math { pub use prometheus_math::f; }\n" }),
    );
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    const errors = checkBorrows(inventory, []);
    expect(errors.some((error) => /mystery::Thing/u.test(error) && /not registered/u.test(error))).toBe(true);
  });

  it("does not mistake a local module path or a glob-imported name for a foreign crate", () => {
    const local = workspace(
      baseCrates({
        mathFiles: { "src/lib.rs": "pub mod shapes { pub struct Square; }\npub fn f(x: shapes::Square) {}\n" },
        coreLib: "pub mod math { pub use prometheus_math::f; }\n",
      }),
    );
    expect(checkBorrows(buildInventory(local), [])).toEqual([]);
    const glob = workspace(
      baseCrates({
        mathFiles: { "src/lib.rs": "pub mod shapes { pub mod round { pub struct Disc; } }\nuse shapes::*;\npub fn f(x: round::Disc) {}\n" },
        coreLib: "pub mod math { pub use prometheus_math::f; }\n",
      }),
    );
    expect(checkBorrows(buildInventory(glob), [])).toEqual([]);
  });

  it("ignores std paths, primitives, parameter names that look like crates and internal crates", () => {
    const lib = "use std::fmt;\npub struct Named;\nimpl fmt::Display for Named { fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { Ok(()) } }\npub fn scale(half: f32, libm: u8) -> f32 { half }\n";
    const root = workspace(baseCrates({ mathFiles: { "src/lib.rs": lib }, coreLib: "pub mod math { pub use prometheus_math::{scale, Named}; }\n" }));
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    expect(inventory.leaks).toEqual([]);
    expect(checkBorrows(inventory, [])).toEqual([]);
  });

  it("does not treat thiserror::Error as a borrow but does treat serde derives as one", () => {
    const lib = "use thiserror::Error;\n#[derive(Debug, Error)]\npub enum Bad { #[error(\"x\")] X }\n#[derive(serde::Serialize)]\npub struct S;\n";
    const root = workspace(baseCrates({ mathFiles: { "src/lib.rs": lib }, coreLib: "pub mod math { pub use prometheus_math::{Bad, S}; }\n" }));
    const inventory = buildInventory(root);
    expect(inventory.errors).toEqual([]);
    expect(inventory.borrows).toEqual({ serde: ["math"] });
  });

  it("ignores items behind a feature that is off, and sees them when a member turns it on", () => {
    const lib = `${MATH_LIB}
#[cfg(feature = "legacy-glam-deref")]
mod legacy {
    use super::Vec3;
    impl core::ops::Deref for Vec3 {
        type Target = glam::Vec3;
        fn deref(&self) -> &glam::Vec3 { &self.0 }
    }
}
#[cfg(feature = "legacy-glam-deref")]
impl core::ops::DerefMut for Vec3 {
    fn deref_mut(&mut self) -> &mut glam::Vec3 { &mut self.0 }
}
#[cfg(feature = "legacy-glam-deref")]
impl core::convert::From<glam::Vec3> for Vec3 { fn from(v: glam::Vec3) -> Self { Self(v) } }
`;
    const off = buildInventory(workspace(baseCrates({ mathFiles: { "src/lib.rs": lib } })));
    expect(off.errors).toEqual([]);
    expect(checkBorrows(off, BYTEMUCK_IN_MATH)).toEqual([]);

    const on = buildInventory(
      workspace(
        baseCrates({
          mathFiles: { "src/lib.rs": lib },
          coreDeps: { "prometheus-math": '{ path = "../../foundation/prometheus-math", features = ["legacy-glam-deref"] }' },
        }),
      ),
    );
    expect(on.errors).toEqual([]);
    const errors = checkBorrows(on, BYTEMUCK_IN_MATH);
    expect(errors.some((error) => /glam::Vec3/u.test(error) && /banned/u.test(error))).toBe(true);
  });

  it("keeps the shipped registry free of banned crates and documented", () => {
    for (const entry of REGISTERED_FACADE_BORROWS) {
      expect(FORBIDDEN_FACADE_CRATES.includes(entry.crate)).toBe(false);
      expect(KNOWN_EXTERNAL_CRATES.includes(entry.crate)).toBe(true);
      expect(entry.phase).toMatch(/^PX-\d/u);
      expect(entry.reason.length > 10).toBe(true);
    }
  });

  it("mirrors the registry in the dependency policy table (section 2.1)", () => {
    const policy = readFileSync(new URL("../../docs/specifications/prometheus/DEPENDENCY_POLICY.md", import.meta.url), "utf8");
    const section = policy.split(/^### 2\.1 .*$/mu)[1]?.split(/^## /mu)[0] ?? "";
    const documented = [...section.matchAll(/^\|\s*`([a-z0-9_-]+)`\s*\|\s*`([a-z_:]+)`\s*\|[^|]*\|\s*(PX-\d+)\s*\|\s*$/gmu)].map(
      (match) => `${match[1]} ${match[2]} ${match[3]}`,
    );
    const registered = REGISTERED_FACADE_BORROWS.map((entry) => `${entry.crate} ${entry.module} ${entry.phase}`);
    expect(documented.length > 0).toBe(true);
    expect([...documented].sort()).toEqual([...registered].sort());
  });
});

describe("fixture", () => {
  it("is required, and --write creates it deliberately", () => {
    const root = workspace(baseCrates());
    const missing = check(root);
    expect(missing.errors.some((error) => /fixture is missing/u.test(error))).toBe(true);
    const written = check(root, { write: true });
    expect(written.errors).toEqual([]);
    expect(written.written).toBe(true);
    const fixture = JSON.parse(readFileSync(path.join(root, "fixtures", "public-api-v1.json"), "utf8"));
    expect(fixture.schema).toBe("prometheus-public-api/1");
    expect(fixture.borrows).toEqual({ bytemuck: ["math"] });
    expect(Object.keys(fixture.items)).toEqual([...Object.keys(fixture.items)].sort());
    expect(check(root).errors).toEqual([]);
  });

  it("does not depend on the line ending of the fixture file", () => {
    const root = workspace(baseCrates());
    check(root, { write: true });
    const file = path.join(root, "fixtures", "public-api-v1.json");
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("\n", "\r\n"));
    expect(check(root).errors).toEqual([]);
  });

  it("refuses to bless a surface that leaks a banned crate", () => {
    const root = workspace(baseCrates({ mathFiles: { "src/lib.rs": "pub fn f(v: glam::Vec3) {}\n" }, coreLib: "pub mod math { pub use prometheus_math::f; }\n" }));
    const result = check(root, { write: true, registry: [] });
    expect(result.written).toBe(false);
    expect(result.errors.some((error) => /DEPP-001/u.test(error))).toBe(true);
  });

  it("reports an added, removed and changed signature as a readable diff", () => {
    const root = workspace(baseCrates());
    check(root, { write: true });
    const lib = path.join(root, MATH_MEMBER, "src", "lib.rs");
    const changed = MATH_LIB.replace("pub const fn new(x: f32, y: f32, z: f32) -> Self", "pub const fn new(x: f32, y: f32) -> Self")
      .replace("pub struct Aabb {", "pub struct Region {")
      .replace("pub fn length(self) -> f32", "pub fn length(&self) -> f64");
    writeFileSync(lib, `${changed}\npub fn extra() {}\n`);
    writeFileSync(
      path.join(root, CORE_MEMBER, "src", "lib.rs"),
      "pub mod math {\n    pub use prometheus_math::{extra, Region, Vec3, EPSILON};\n}\n\npub const ENGINE_NAME: &str = \"TEST\";\n",
    );
    const result = check(root);
    expect(result.errors.some((error) => /API-1/u.test(error))).toBe(true);
    expect(result.diff).toContain("- prometheus_core::math::Aabb");
    expect(result.diff).toContain("+ prometheus_core::math::Region");
    expect(result.diff).toContain("+ prometheus_core::math::extra");
    expect(result.diff).toContain("~ prometheus_core::math::Vec3");
    expect(result.diff).toContain("    - impl Vec3 :: #[must_use] const fn new(x: f32, y: f32, z: f32) -> Self");
    expect(result.diff).toContain("    + impl Vec3 :: #[must_use] const fn new(x: f32, y: f32) -> Self");
    expect(result.diff).toContain("    + impl Vec3 :: fn length(&self) -> f64");
  });

  it("flags a changed pub field, a changed repr and a changed constant value", () => {
    const root = workspace(baseCrates());
    check(root, { write: true });
    const lib = path.join(root, MATH_MEMBER, "src", "lib.rs");
    writeFileSync(lib, MATH_LIB.replace("pub min: Vec3,", "pub min: Vec3, pub extra: u8,").replace("transparent", "C").replace("1.0e-6", "1.0e-5"));
    const result = check(root);
    expect(result.diff.some((line) => line.includes("pub extra: u8"))).toBe(true);
    expect(result.diff.some((line) => line.includes("#[repr(C)]"))).toBe(true);
    expect(result.diff.some((line) => line.includes("EPSILON: f32 = 1.0e-5"))).toBe(true);
  });

  it("rejects a fixture with an unknown schema or invalid JSON", () => {
    const root = workspace(baseCrates());
    mkdirSync(path.join(root, "fixtures"), { recursive: true });
    const file = path.join(root, "fixtures", "public-api-v1.json");
    writeFileSync(file, "{ not json");
    expect(check(root).errors.some((error) => /not valid JSON/u.test(error))).toBe(true);
    writeFileSync(file, JSON.stringify({ schema: "other/9", items: {} }));
    expect(check(root).errors.some((error) => /unknown fixture schema/u.test(error))).toBe(true);
  });
});

describe("command line", () => {
  it("rejects unknown arguments with exit code 2", () => {
    const result = spawnSync(process.execPath, [script, "--bogus"], { encoding: "utf8" });
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/usage/u);
  });
});
