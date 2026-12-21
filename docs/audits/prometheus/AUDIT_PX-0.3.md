# Auditoria PROMETHEUS · PX-0.3 · fachada sem tipo emprestado

**Data:** 17 de dezembro de 2026

**Escopo:** `prometheus-math` (L0), a API pública de `prometheus-core` (L4), o
verificador de API pública, a fixture `prometheus/fixtures/public-api-v1.json`,
o piso de `glam` no manifesto do workspace, a integração em `package.json` e no
CI, e os documentos de estado

**Resultado:** implementada; `cargo test` e `cargo clippy` nativos `BLOQUEADO`
localmente (sem linker MSVC). A prova nativa é o job «Rust · PROMETHEUS» do CI,
que ainda não foi executado sobre este corte. Nada foi commitado nem enviado, e
nenhum ramo foi criado.

## Resultado

| Contrato | Evidência | Resultado |
| :-- | :-- | :-- |
| PX-005 · nenhum tipo de `glam` na fachada | `npm run verify:prometheus-api`: 92 entradas na superfície pública e nenhuma ocorrência de `glam`; três controles negativos reprovam (campo `pub glam::Vec2`, `glam::Vec2` escrito na fachada e a feature de reversão ligada pela fachada) | `PASSOU` |
| API-1 · inventário versionado | a superfície extraída é igual a `prometheus/fixtures/public-api-v1.json`; assinatura alterada reprova com diff legível | `PASSOU` |
| API-2 e API-3 · empréstimos registrados | `REGISTERED_FACADE_BORROWS` (sete linhas) é o espelho exato da tabela da §2.1 da política (um teste prova a igualdade); crate fora da lista, módulo não registrado e linha obsoleta reprovam | `PASSOU` |
| layout | `Transform` 48 B/alinhamento 16 e `Aabb` 32 B preservados; `Vec2` 8, `Vec3` 12, `Vec4` 16, `Quat` 16, `Mat3` 36, `Mat4` 64 B | `PASSOU` em wasm32 (complementar); `Vec4`, `Quat` e `Mat4` têm alinhamento 16 em todos os alvos |
| determinismo da álgebra | soma, escala, `cross` e `dot` reproduzem os bits IEEE de uma referência calculada de forma independente no Node (`Math.fround`) | `PASSOU` em wasm32 (complementar) |
| lints estritos | `clippy::all` + `pedantic` com `-D warnings`, `unwrap_used`, `expect_used`, `panic`, `float_cmp` negados, sobre `error`, `math`, `alloc`, `ecs` e a fachada, nos alvos `lib` e `test`, com a feature de reversão desligada e ligada | `PASSOU` no harness de metadados (complementar); gate nativo `BLOQUEADO` |
| rollback | `legacy-glam-deref` restaura `Deref` para o tipo de `glam`; desligada por padrão e não habilitada por nenhum membro | `PASSOU` (teste dedicado em wasm32; `cargo metadata` mostra que ninguém a liga) |

## O que mudou

| Arquivo | Mudança |
| :-- | :-- |
| `prometheus/crates/foundation/prometheus-math/src/lib.rs` | reescrito: `Vec2`, `Vec3`, `Vec4`, `Quat`, `Mat3` e `Mat4` passam a `#[repr(transparent)]` com **campo privado**, derivam `Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable` e ganham API própria (constantes, `new`/`splat`/`from_array`/`to_array`, acessores `x()…w()`, `dot`, `length`, `length_squared`, `try_normalize`, `min`, `max`, `lerp`, `approx_eq`, `cross`, `extend`/`truncate`, operadores; `Quat` com `try_from_axis_angle`, `mul_vec3`; `Mat4` com `look_at_rh`, `perspective_rh`, `from_scale_rotation_translation`, `mul_vec4`, `transform_point3`/`transform_vector3`). `Transform` e `Aabb` mantêm campos públicos e layout; `Transform::to_matrix` devolve `Mat4` próprio; `Aabb` ganha `try_new`, `from_point`, `center`, `half_extents`, `contains_point`, `intersects`, `merge`. 41 testes (um a mais com a feature) |
| `prometheus/crates/foundation/prometheus-math/Cargo.toml` | `[features] default = []` e `legacy-glam-deref = []` |
| `prometheus/Cargo.toml` | piso de `glam` de `0.33` para `0.33.2` (D3); o lock não muda |
| `scripts/verify/verify_prometheus_api.js` | **novo**: tokenizador, analisador de itens, resolução de nomes, inventário canônico e checagem DEPP-001 (D2) |
| `scripts/verify/verify_prometheus_api.test.js` | **novo**: 44 testes com workspaces sintéticos |
| `prometheus/fixtures/public-api-v1.json` | **novo**: inventário v1 da API pública (92 entradas; ver «Fixture») |
| `package.json` | script `verify:prometheus-api`; a cadeia `check` o executa logo depois de `verify:prometheus` |
| `.github/workflows/ci.yml` | passo «Superfície de API pública» no job PROMETHEUS, depois de «Fronteiras de camada» |
| `docs/planning/ROADMAP.md`, `docs/planning/PLAN_PROMETHEUS.md` | PX-0.3 implementado; promoção de PX-0 passa a depender só do job de CI; contrato do corte |
| `docs/specifications/prometheus/DEPENDENCY_POLICY.md` | DEPP-001 e a linha de `glam` atualizadas; nova §2.1 com os empréstimos registrados |
| `docs/specifications/prometheus/ARCHITECTURE.md`, `docs/specifications/prometheus/README.md` | PX-005 sem «dívida aberta»; nova §3.2 (API-1…API-3); estado da fase |
| `prometheus/README.md`, `docs/quality/VALIDATION.md`, `docs/BRAIN_PRO.md` | comando e regra de regeneração da fixture |
| `README.md` | somente o indicador de PX-0 (`[■■■■]`) e o texto da linha; nenhum selo `?v=` e nenhum ativo gerado foi tocado |
| `prometheus/crates/facade/prometheus-core/src/lib.rs` | **sem mudança**: as reexportações continuam resolvendo (ver o harness da fachada) |

## Fixture · origem, ambiente e motivo

| Item | Valor |
| :-- | :-- |
| arquivo | `prometheus/fixtures/public-api-v1.json` (schema `prometheus-public-api/1`) |
| comando | `node scripts/verify/verify_prometheus_api.js --write` |
| data e árvore | 17 de dezembro de 2026, sobre o worktree com PX-0.2 e PX-0.3 aplicados e sem commit |
| ambiente | Windows 10 Pro 10.0.19045; Node v26.14.0; nenhuma dependência instalada |
| motivo | primeira versão do inventário (v1); já nasce com `World::spawn -> EngineResult<Entity>` (D1 de PX-0.2) e sem `glam` |
| tamanho | 92 entradas, 599 linhas, 35 851 bytes, SHA-256 `d6b02517…549b` (dos bytes gerados, com LF; o checkout com `core.autocrlf=true` troca o fim de linha sem afetar a comparação) |
| reprodução | duas gerações consecutivas e a fixture têm o mesmo SHA-256; o resultado não depende do diretório de trabalho; a comparação ignora o fim de linha (CRLF e LF equivalem) |

O arquivo lista, por item exportado pela fachada, uma linha canônica
(`struct`, `enum`, `trait`, `fn`, `const`, `type`) mais uma linha por membro
público e por `impl`, em ordem lexicográfica, e o bloco `borrows` com os crates
de terceiros que aparecem por módulo. Mudar uma assinatura sem regenerar o
arquivo reprova o CI; regenerar é um ato deliberado e fica no diff do commit.

## Decisões e desvios

**D2 · O inventário vem do código-fonte, não de `rustdoc` JSON.** O contrato
original previa «`rustdoc` JSON versionado». No toolchain estável fixado
(`rustdoc 1.97.1 (8bab26f4f 2026-07-14)`), `rustdoc --crate-type lib
--output-format json` termina com «error: the -Z unstable-options flag must be
passed to enable --output-format for documentation generation (see
https://github.com/rust-lang/rust/issues/76578)». Habilitá-lo pediria nightly ou
`RUSTC_BOOTSTRAP`; nenhum dos dois foi usado e `rust-toolchain.toml` não mudou.
O verificador lê os fontes com um tokenizador e um analisador de itens próprios
(Node puro, sem dependência nova e sem compilador, portanto também roda sem
`node_modules`). A análise é **sintática**: resolve `mod`, `use` e `pub use`
(inclusive entre crates do workspace), ignora `#[cfg(test)]` e itens sob feature
desligada, expande aliases de tipo e extrai structs (campos públicos e
`#[repr]`), enums, traits, funções, constantes, aliases e `impl`. Fecha em
falha diante do que não interpreta: macro em posição de item, `#[path]`,
`cfg_attr`, predicado `cfg` além de `test` e `feature`, `union`, bloco `extern`,
`#[macro_export]`, glob de crate externo, reexportação com renomeação e derive
externo desconhecido. Limites: não vê mudança de comportamento sob a mesma
assinatura nem tipos de campos privados, e não substitui a análise semântica do
`rustdoc`; reavaliar quando o formato JSON estabilizar.

**D3 · Piso do `glam` em `0.33.2`.** `Mat4::look_at_rh` e `Mat4::perspective_rh`
estão `#[deprecated]` no `glam 0.33.6` do lock, e o `-D warnings` do workspace
transforma o aviso em erro. As substitutas são as funções livres do módulo
`camera` (`camera::rh::view::look_at_mat4` e
`camera::rh::proj::directx::perspective`, esta com profundidade 0..1, a
convenção de `wgpu`). O atributo de depreciação cita `0.33.1`, mas o
`CHANGELOG.md` do próprio crate registra o módulo `camera` em **0.33.2**
(28 de junho de 2026); vale o changelog. O manifesto passou de `"0.33"` para
`"0.33.2"` para declarar o mínimo real. É edição de requisito de uma dependência
que já existe: o lock fica byte a byte igual (`cargo metadata --locked
--offline`) e nenhuma dependência nova entrou.

**D4 · Empréstimos registrados além dos citados no contrato.** O contrato
nomeava `wgpu` e `winit` (revisão em PX-2). O inventário real encontrou outros
quatro pontos, e todos entraram em `REGISTERED_FACADE_BORROWS` com motivo e fase:
`bytemuck` em `math` (derives `Pod` e `Zeroable`), em `alloc`
(`FrameArena::alloc_slice<T: Pod>`) e em `ecs` (`Component: … + Pod`), e `blake3`
em `testkit` (`DeterminismHarness::finalize` e `assert_matches`). **A fase de
revisão PX-2 dessas quatro linhas é proposta deste corte**, não decisão
anterior: o supervisor deve confirmá-la ou trocá-la. `blake3` consta como
dependência permanente na política; a linha registra apenas que o tipo aparece
na API.

| Pacote | Módulo da fachada | Fase |
| :-- | :-- | :-- |
| `wgpu` | `gpu`, `window` | PX-2 |
| `winit` | `window` | PX-2 |
| `bytemuck` | `math`, `alloc`, `ecs` | PX-2 (proposta) |
| `blake3` | `testkit` | PX-2 (proposta) |

**D5 · Domínios dos construtores falíveis.** Os construtores que podiam produzir
valor inválido devolvem `Option`, sem `panic` nem `unwrap`: `try_normalize`
recusa componente não finito ou comprimento até `1e-6`; `Quat::try_from_axis_angle`
recusa eixo degenerado e ângulo não finito; `Mat4::look_at_rh` recusa `eye ==
center`, `up` nulo e `up` paralelo à direção de visada; `Mat4::perspective_rh` recusa campo
de visão fora de `(0, π)`, aspecto não positivo, `near ≤ 0`, `far ≤ near`, valor
não finito e resultado não finito; `Aabb::try_new` recusa componente não finito e
`min > max`. Esses limites são decisão deste corte (o contrato fixava só o tipo
de retorno) e estão cobertos por testes.

**D6 · Alinhamento.** `Vec4`, `Quat` e `Mat4` têm alinhamento 16 em **todos** os
alvos, também no caminho escalar do `glam`; `Vec2`, `Vec3` e `Mat3` são escalares
(8, 12 e 36 B). `Transform` (`#[repr(C, align(16))]`, 48 B) e `Aabb`
(`#[repr(C)]`, 32 B) não mudaram de layout.

**D7 · A feature de reversão e a unificação de features.** `legacy-glam-deref`
só acrescenta `impl Deref` para o tipo de `glam`; não restaura o campo público
nem `From`. Como o Cargo unifica features no workspace, o verificador considera
ligada qualquer feature que algum membro peça: se `prometheus-core` (ou qualquer
outro crate) a habilitar, os tipos de `glam` voltam à superfície e o gate
reprova por DEPP-001, sem exceção possível. Usar o rollback exige, portanto,
uma decisão consciente que altera o verificador.

## Ambiente

| Item | Valor |
| :-- | :-- |
| Sistema | Windows 10 Pro 10.0.19045; `core.autocrlf=true` (worktree em CRLF, índice em LF) |
| Rust | `rustc 1.97.1`, `cargo 1.97.1`, `clippy 0.1.97`, `rustdoc 1.97.1` (alvo `x86_64-pc-windows-msvc`, fixado por `prometheus/rust-toolchain.toml`) |
| Node / npm | `v26.14.0` / `11.21.3` |
| Linker | ausente: sem MSVC Build Tools nem Windows SDK; o único `link.exe` no `PATH` é o `link` do coreutils do Git |
| `node_modules` | ausente; `vitest` indisponível |
| Rede | nada foi baixado ou instalado |

## Gates

| Comando | Estado | Observação |
| :-- | :-- | :-- |
| `npm run verify:prometheus` | `PASSOU` | «PROMETHEUS layer policy verified» |
| `npm run verify:prometheus-api` | `PASSOU` | «PROMETHEUS public API verified (92 entries)» |
| seis controles negativos de `verify:prometheus-api` | `PASSOU` | cada mutação reprova com exit 1 e o diagnóstico esperado (abaixo); depois da restauração os quatro arquivos voltam ao SHA-256 original e o gate volta a passar |
| `npm run verify:automation` | `PASSOU` | «automation policy verified», já com o passo novo do CI |
| `npm run verify:docs` | `PASSOU` | «documentação verificada: 73 arquivos, 283 links locais», já com esta auditoria |
| `npm run verify:reserved -- --require-list` | `PASSOU` | «reserved terms verified: 42 terms»; o intervalo de commits (`--range origin/main..HEAD`) só se aplica depois do commit |
| `cargo fmt --all -- --check --config newline_style=Windows` (em `prometheus/`) | `PASSOU` | |
| `cargo fmt --all -- --check` sobre cópia LF dos 11 `.rs`, com o `rustfmt.toml` do projeto | `PASSOU` | equivale ao job Linux |
| `cargo metadata --locked --offline` | `PASSOU` | lock em sincronia com os manifestos e **inalterado** byte a byte; `glam` resolvido em `0.33.6`, nenhum membro liga `legacy-glam-deref` |
| `cargo clippy --workspace --all-targets --locked -- -D warnings` | **`BLOQUEADO`** localmente | `linking with link.exe failed … link: extra operand '…build_script_build-….rcgu.o'`; falha já nos `build.rs` de `proc-macro2`, `quote` e `libm`; exit 101 |
| `cargo test --workspace --all-targets --locked` | **`BLOQUEADO`** localmente | o mesmo erro de linker, exit 101 |
| `cargo audit`, `npm audit` | `NÃO EXECUTADO` | `cargo-audit` e o banco de avisos não estão instalados e instalá-los exige download; `npm audit` exige o registro. Nenhuma dependência entrou e o lock não mudou |
| `vitest run` dos dois arquivos de verificadores | `NÃO EXECUTADO` | sem `node_modules`; ver o shim abaixo |
| `npm run check` | `NÃO EXECUTADO` | depende de `node_modules` e de etapas fora do escopo (typecheck, build, navegador) |

Nenhum gate bloqueado foi declarado aprovado.

### Controles negativos do verificador de API

Cada controle muta **um** arquivo do worktree, roda `node
scripts/verify/verify_prometheus_api.js` e restaura o arquivo a partir de uma
cópia (a restauração roda mesmo se algo falhar).

| # | Mutação temporária | Resultado |
| :-- | :-- | :-- |
| 0 | nenhuma (linha de base) | exit 0 |
| 1 | `Vec2::length(self)` vira `length(&self)` | exit 1: `API-1` e o diff `- impl Vec2 :: … fn length(self) -> f32` / `+ impl Vec2 :: … fn length(&self) -> f32` |
| 2a | `pub struct Vec2(glam::Vec2)` vira `pub struct Vec2(pub glam::Vec2)` (a regressão original) | exit 1: `DEPP-001 glam::Vec2 appears in the public surface of prometheus_core::math::Vec2; glam is banned…`; `--write` recusa gravar (exit 1) e a fixture mantém o SHA-256 |
| 2b | `pub fn passthrough(v: glam::Vec2) -> glam::Vec2` escrito direto na fachada | exit 1: `DEPP-001 glam::Vec2 … prometheus_core::leak::passthrough` |
| 3 | `prometheus-core` liga `legacy-glam-deref` em `prometheus-math` | exit 1: seis `DEPP-001` (`Mat3`, `Mat4`, `Quat`, `Vec2`, `Vec3`, `Vec4`) |
| 4 | função com `rand::rngs::StdRng` na fachada (crate fora da lista) | exit 1: `DEPP-001 rand::rngs::StdRng … rand is not registered for module extra` |
| 5 | função com `&wgpu::Device` em um módulo não registrado | exit 1: `DEPP-001 wgpu::Device … wgpu is not registered for module elsewhere` |

## Evidência complementar sem linker

Esta evidência **não substitui** `cargo test` e `cargo clippy` nativos. Ela usa
ferramentas do mesmo toolchain fixado e foi montada fora do repositório; nenhum
arquivo auxiliar aparece em `git status`.

- **Clippy (perfil estrito do workspace).** `clippy-driver` sobre `error`,
  `math`, `alloc` e `ecs`, alvos `lib` e `test`, com o conjunto exato de lints do
  workspace e `-D warnings`. Os derives de `thiserror` e `bytemuck` foram
  expandidos à mão em cópias de trabalho (proc-macros exigem linker); o código
  lido é o do repositório. Resultado: oito combinações `LIMPO` com a feature
  desligada e oito com `legacy-glam-deref` ligada, zero falhas. Controle
  negativo: violações plantadas (`cast_possible_truncation`, `panic`,
  `unwrap_used`, `expect_used`, `float_cmp`) foram acusadas em todos os crates e
  alvos. Durante o desenvolvimento o clippy 1.97 também recusou `==` entre
  arrays de `f32` (`float_cmp`), motivo de os testes compararem `to_bits()`.
- **Testes em wasm32 + Node.** Testes compilados para `wasm32-unknown-unknown`
  (ligados com o `rust-lld` incluso) e executados no Node, uma instância por
  teste. Resultado: 56 de 56 `PASSOU` (`error` 2, `math` 41, `alloc` 6, `ecs` 7)
  no caminho escalar do `glam`, e 56 de 56 com `-C target-feature=+simd128`; com
  a feature de reversão são 57 de 57 nos dois caminhos. Controle negativo:
  uma asserção falsa e um `Err` plantados produziram `FALHOU` e os 56 testes
  reais seguiram passando.
- **Fachada `prometheus-core`.** Código real de `error`, `math`, `alloc`, `ecs`,
  `bridge` e `render-graph`, mais o `blake3 1.8.7` real (Rust portátil). **Só
  `prometheus-gpu` e `prometheus-window` são stubs de nomes**, porque `wgpu` e
  `winit` não ligam sem o MSVC; para esses dois módulos a evidência prova apenas
  que o nome reexportado resolve. Resultado: clippy estrito `LIMPO` nos alvos
  `lib` e `test`; 6 de 6 testes `PASSOU` em wasm32, entre eles
  `reexports_are_accessible`. Controles negativos: plantio acusado no clippy
  (`cast_possible_truncation`, `unwrap_used`, `float_cmp`) e asserção falsa
  plantada em wasm32 produziu `FALHOU`.
- **Caminho SSE2 (x86_64).** Compila, passa no clippy e tem as constantes
  avaliadas em tempo de compilação, mas **nenhum teste foi executado de forma
  nativa**: a execução em x86_64 só acontece no CI.
- **Testes dos verificadores.** Sem `vitest`, os arquivos reais de testes
  rodaram por um shim mínimo (`describe`, `it`, `afterEach`, `expect` com
  `toBe`, `toEqual`, `toMatch`, `toContain`, `toHaveLength`, `toThrow` e
  `.not`). Resultado: 44 de 44 em `verify_prometheus_api.test.js` e 15 de 15 em
  `verify_prometheus_layers.test.js`. Os 44 testes cobrem tokenização, features,
  extração (arquivos, traits, enums, impls, itens selados e restritos), a
  recusa de sintaxe desconhecida, DEPP-001 (campo, parâmetro, retorno,
  supertrait, alias de `use`, alias privado em outro módulo ou crate, tipo
  associado, bound, `where`, constante, glob), registro (módulo errado, linha
  obsoleta, linha incompleta, espelho da política), fixture (ausente, `--write`,
  CRLF, diff, schema desconhecido) e linha de comando.

Limites: as derivações expandidas à mão podem divergir das reais em detalhe não
coberto pelo lint; wasm32 tem `usize` de 32 bits; o `vitest` real pode se
comportar de forma diferente do shim. Por isso a prova é o CI.

## Rollback

Sem migração de dados. Duas camadas:

1. **Por feature (um ciclo).** Ligar `legacy-glam-deref` em `prometheus-math`
   devolve `Deref` para o tipo de `glam`. Como o gate de API recusa `glam`
   sem exceção, isso só vale fora do CI de PROMETHEUS ou junto de uma decisão
   explícita (D7). Passado o ciclo, remove-se a feature.
2. **Por commit.** Reverter o corte restaura `Vec2(pub glam::Vec2)` e
   equivalentes. A reversão precisa levar junto: `prometheus-math/Cargo.toml`,
   `prometheus/Cargo.toml` (piso de `glam`), o verificador, seu teste, a fixture,
   o script em `package.json` e o passo do CI. Reverter só o código de
   `prometheus-math` deixaria o gate reprovando por `glam`.

## Riscos e pendências

- Rodar o job «Rust · PROMETHEUS» do CI (Linux e Windows) é a prova de
  `cargo test` e `cargo clippy`; até lá o corte consta como implementado, não
  como aprovado. É a única condição para promover PX-0 e abrir PX-1.1.
- O caminho SSE2 de `glam` só roda nativamente no CI; os testes de layout e de
  bits IEEE são os que mais merecem atenção ali.
- Confirmar as fases de revisão de `bytemuck` e `blake3` (D4) e decidir, em
  PX-2, se esses tipos ficam atrás de tipos próprios ou se as linhas são
  renovadas.
- A análise é sintática (D2): uma macro em posição de item na fachada, ou um
  derive externo novo, reprova até alguém ensinar o verificador a interpretá-lo.
  Isso é intencional, mas vai aparecer como atrito na primeira vez.
- Rodar `npm run verify:reserved -- --require-list --range origin/main..HEAD`
  antes de publicar, como pede o `AGENTS.md`, e `vitest` e `npm run check` em uma
  máquina com dependências instaladas.
- `AGENTS.md` não foi editado. Sugestão: na linha dos gates de PROMETHEUS,
  acrescentar `npm run verify:prometheus-api` ao lado de `npm run
  verify:prometheus` e registrar que `prometheus/fixtures/public-api-v1.json` só
  muda pelo comando `--write`.
- `gpu`, `window`, `ecs` e `testkit` não foram refatorados (fora de escopo): os
  empréstimos que eles ainda expõem estão registrados, não resolvidos.
