# Auditoria PROMETHEUS · PX-0.2 · dívida de lints L0/L1

**Data:** 16 de dezembro de 2026

**Escopo:** `prometheus-error`, `prometheus-math`, `prometheus-alloc` (L0) e
`prometheus-ecs` (L1), o verificador PX-L06 e os documentos de estado

**Resultado:** implementada; `cargo test` e `cargo clippy` nativos `BLOQUEADO`
localmente (sem linker MSVC). A prova nativa é o job «Rust · PROMETHEUS» do CI,
que ainda não foi executado sobre este corte. Nada foi commitado nem enviado.

## Resultado

| Contrato | Evidência | Resultado |
| :-- | :-- | :-- |
| PX-L06 | os nove crates do workspace declaram `[lints] workspace = true`; `LINT_DEBT` está vazio | `PASSOU` (`npm run verify:prometheus`) |
| lints estritos | `clippy::all` + `pedantic` com `-D warnings`, `unwrap_used`, `expect_used`, `panic`, `float_cmp` negados, sobre as quatro bibliotecas e seus testes | `PASSOU` no harness de metadados (complementar); gate nativo `BLOQUEADO` |
| testes sem `unwrap` | todos os testes de `alloc` e os testes de `ecs` que antes usavam `unwrap` retornam `Result`; nenhum `unwrap`, `expect`, `panic!` nem `#[allow]` existe nos quatro crates | `PASSOU` (harness e busca textual) |
| layout | `size_of::<Transform>() == 48`, `align_of::<Transform>() == 16`, `size_of::<Aabb>() == 32` | preservado; testes `PASSOU` em wasm32 (complementar) |
| `thiserror` único major | `prometheus-error` passou de `thiserror 1.0.69` para `2.0.20`; o lock ainda contém `1.0.69` por causa de `winit` | **parcial**, ver «Divergência: `thiserror`» |

## O que mudou

| Arquivo | Mudança |
| :-- | :-- |
| `prometheus/crates/foundation/prometheus-error/Cargo.toml` | metadados e `thiserror` herdados do workspace; `[lints] workspace = true` |
| `prometheus/crates/foundation/prometheus-math/Cargo.toml` | metadados herdados; `resolver = "2"` local removido; `bytemuck` pelo workspace (o `derive` já vem do workspace); `[lints] workspace = true` |
| `prometheus/crates/foundation/prometheus-alloc/Cargo.toml` | metadados herdados; `resolver = "2"` local removido; `bytemuck` pelo workspace; `[lints.rust] unsafe_code = "forbid"` substituído por `[lints] workspace = true` (o workspace já tem `unsafe_code = "forbid"`) |
| `prometheus/crates/substrate/prometheus-ecs/Cargo.toml` | metadados herdados; `[lints] workspace = true` |
| `prometheus/Cargo.lock` | uma linha: dependência de `prometheus-error` passa de `thiserror 1.0.69` para `thiserror 2.0.20`; nenhum pacote entrou ou saiu e nenhuma outra versão mudou |
| `prometheus-alloc/src/lib.rs` | somente testes: retornam `Result`; `unwrap` virou `?`; `unwrap_err` virou `let Err(EngineError::ArenaExhausted { .. }) = … else { … }` |
| `prometheus-ecs/src/lib.rs` | `Entity::index` sem `as` com perda; `entity_count` sem closure redundante; **`World::spawn` agora devolve `EngineResult<Entity>`** (D1); testes retornam `Result`; dois testes novos |
| `prometheus-error/src/lib.rs`, `prometheus-math/src/lib.rs` | sem mudança: sob o perfil estrito do workspace os dois já estavam `LIMPO` no baseline (controle abaixo); os campos públicos `glam` de `math` ficam para PX-0.3 |
| `scripts/verify/verify_prometheus_layers.js` | `LINT_DEBT` é um `Set` vazio; o mecanismo de PX-L06 não mudou |
| `scripts/verify/verify_prometheus_layers.test.js` | bloco novo «PX-L06 · lints do workspace» com quatro testes |
| `docs/planning/ROADMAP.md`, `docs/planning/PLAN_PROMETHEUS.md`, `docs/specifications/prometheus/README.md`, `docs/specifications/prometheus/ARCHITECTURE.md`, `docs/README.md`, `README.md` | estado de PX-0.2 sincronizado; próximo gate passa a ser PX-0.3; indicador de PX-0 em `[■■■□]` (PX-0.1, 0.2 e 0.4 implementados). Nenhum selo `?v=` e nenhum ativo gerado foi tocado |

## Decisões e desvios

**D1 · `World::spawn` passa a ser falível.** O ramo de slot novo fazia
`self.slots.len() as u32`, truncamento que o pedantic recusa e que, em uma
sessão com mais de `u32::MAX` slots, geraria um índice repetido. A alternativa
de devolver `Entity::NULL` em silêncio foi descartada: esconde a falha. Agora o
índice sai de `u32::try_from` e a exaustão devolve
`EngineError::InvalidArgument { crate_name: "prometheus-ecs", symbol: "World::spawn", reason: "Entity slot index space is exhausted" }`
sem alterar o mundo (rejeição atômica). `CommandBuffer::apply` propaga o erro
com `?`. Nenhum outro crate chama `World::spawn` (`prometheus-core` apenas
reexporta `World`) e o inventário de API pública de PX-0.3 ainda não existe, de
modo que a mudança de assinatura não quebra consumidor algum. O auxiliar
`next_slot_index` é genérico sobre `TryFrom` para que o caminho de erro seja
testável em qualquer largura de ponteiro (em wasm32 `usize` tem 32 bits).

**Divergência: `thiserror`.** A premissa do corte, de que o major 1.x
desapareceria do lock, não se sustenta. `prometheus-error` e todos os crates do
projeto já usam `thiserror 2.0.20`, mas `winit 0.30.13`, trazido por
`prometheus-window`, puxa `thiserror 1.0.69` por `calloop 0.13.0`, `ndk 0.9.0` e
`smithay-client-toolkit 0.19.2`. Eliminá-lo exige atualizar ou reconfigurar
`winit`, que é outro domínio de dependência (DEPP-005/006) e fora deste corte
(WIP 1). O estado verificável hoje é: `cargo tree -p prometheus-error --depth 1`
mostra apenas `thiserror v2.0.20`; `cargo tree --target all -i thiserror@1.0.69`
mostra somente os três dependentes transitivos acima.

**Mecanismo do verificador.** O teste que prova a trava de PX-L06 acrescenta
temporariamente uma entrada a `LINT_DEBT` (`Object.freeze` não congela o
conteúdo de um `Set`) e a remove em `finally`, confirmando em seguida que o
tamanho voltou a zero.

## Ambiente

| Item | Valor |
| :-- | :-- |
| Sistema | Windows 10 Pro 10.0.19045; `core.autocrlf=true` (worktree em CRLF, índice em LF) |
| Rust | `rustc 1.97.1`, `cargo 1.97.1`, `clippy 0.1.97` (alvo `x86_64-pc-windows-msvc`, fixado por `prometheus/rust-toolchain.toml`) |
| Node / npm | `v26.14.0` / `11.21.3` |
| Linker | ausente: sem MSVC Build Tools nem Windows SDK; o único `link.exe` no `PATH` é o `link` do coreutils do Git (`link (GNU coreutils) 8.32`) |
| `node_modules` | ausente; `vitest` indisponível |
| Rede | nada foi baixado ou instalado |

## Gates

| Comando | Estado | Observação |
| :-- | :-- | :-- |
| `npm run verify:prometheus` | `PASSOU` | «PROMETHEUS layer policy verified» |
| `npm run verify:reserved -- --require-list` | `PASSOU` | «reserved terms verified: 42 terms», com a lista local (`~/.config/prometheus/reserved-terms.txt`); o intervalo de commits (`--range origin/main..HEAD`) só se aplica depois do commit |
| `npm run verify:automation` | `PASSOU` | «automation policy verified» |
| `npm run verify:docs` | `PASSOU` | «documentação verificada: 72 arquivos, 279 links locais», já com esta auditoria e os links novos |
| `cargo fmt --all -- --check --config newline_style=Windows` (em `prometheus/`) | `PASSOU` | o checkout em CRLF contra `newline_style = "Unix"` reprova sem mudança de conteúdo, como já registrado em PX-0.1 |
| `rustfmt --check` sobre cópias LF dos quatro `lib.rs`, com `rustfmt.toml` do projeto | `PASSOU` | equivale ao job Linux; controle negativo com uma função mal formatada foi recusado |
| `cargo metadata --locked --offline` | `PASSOU` | lock em sincronia com os manifestos |
| `cargo clippy --workspace --all-targets --locked -- -D warnings` | **`BLOQUEADO`** localmente | `linking with link.exe failed … link: extra operand '…build_script_build-….rcgu.o'`; não compila sequer os `build.rs` de `proc-macro2`, `quote`, `libm` e `thiserror` |
| `cargo test --workspace --all-targets --locked` | **`BLOQUEADO`** localmente | o mesmo erro de linker, nos mesmos quatro `build.rs` |
| `cargo audit`, `npm audit` | `NÃO EXECUTADO` | `cargo-audit` e o banco de avisos não estão instalados e instalá-los exige download; `npm audit` exige o registro. A raiz não mudou e o lock de PROMETHEUS ganhou apenas uma aresta entre versões que já estavam nele |
| `vitest run scripts/verify/verify_prometheus_layers.test.js` | `NÃO EXECUTADO` | sem `node_modules`; ver o shim abaixo |
| `npm run check` | `NÃO EXECUTADO` | depende de `node_modules` e de etapas fora do escopo (typecheck, build, navegador) |

Nenhum gate bloqueado foi declarado aprovado.

## Evidência complementar sem linker

Esta evidência **não substitui** `cargo test` e `cargo clippy` nativos. Ela usa
ferramentas do mesmo toolchain fixado e foi montada fora do repositório.

- **Clippy (perfil estrito do workspace).** `clippy-driver` sobre os quatro
  crates, nos alvos `lib` e `test`, com o conjunto exato de lints do workspace e
  `-D warnings`. As derivações `thiserror` e `bytemuck` foram expandidas à mão
  em cópias de trabalho (proc-macros exigem linker); o código-fonte lido é o do
  repositório. Resultado: oito combinações `LIMPO`, zero falhas. Controles
  negativos: (1) o mesmo harness sobre o código **anterior** ao corte reprova
  três alvos (`alloc` testes, `ecs` biblioteca e `ecs` testes) com 25
  diagnósticos, contando em dobro o que a biblioteca de `ecs` repete nos dois
  alvos: 19 `unwrap_used`, 2 `redundant_closure_for_method_calls`, 2
  `cast_possible_truncation` de `usize` para `u32` e 2 de `u64` para `u32`;
  `error` e `math` já estavam `LIMPO`; (2) um plantio de
  `cast_possible_truncation`, `panic`, `unwrap_used`, `expect_used` e `float_cmp`
  foi acusado em todos os crates e alvos.
- **Testes em wasm32.** Os testes dos quatro crates foram compilados para
  `wasm32-unknown-unknown` (ligado com o `rust-lld` incluso) e executados no
  Node, uma instância por teste. Resultado: 19 de 19 `PASSOU` (`error` 2,
  `math` 4, `alloc` 6, `ecs` 7). Controle negativo: uma asserção falsa e um
  `Err` plantados produziram `FALHOU` e os 19 testes reais seguiram passando.
- **Testes do verificador.** Sem `vitest`, o arquivo real de testes foi
  executado por um shim mínimo (`describe`, `it`, `afterEach`, `expect`).
  Resultado: 15 de 15. O autoteste do shim reprova as três expectativas falsas
  (1 de 4 passa, saída 1). Controle negativo: os testes novos contra o
  verificador antigo falham (10 de 15), incluindo os quatro de PX-L06.
- **Travamento mútuo de PX-L06.** O verificador antigo (dívida de quatro
  crates) contra os manifestos novos reprova com quatro mensagens «PX-L06 debt
  is closed; remove the crate from LINT_DEBT».

Limites: as derivações expandidas à mão podem divergir das reais em detalhe
não coberto pelo lint; wasm32 tem `usize` de 32 bits; o `vitest` real pode se
comportar de forma diferente do shim. Por isso a prova é o CI.

## Rollback

Sem migração de dados. Cada crate reverte de forma independente:
restaurar `Cargo.toml` do crate, `prometheus/Cargo.lock` e a entrada do crate em
`LINT_DEBT` (o verificador exige essa simultaneidade). Reverter D1 devolve
`World::spawn` a `-> Entity` e restaura `self.slots.len() as u32` (e, com ele,
a dívida de pedantic em `ecs`).

## Riscos e pendências

- Rodar o job «Rust · PROMETHEUS» do CI (Linux e Windows) é a prova de
  `cargo test` e `cargo clippy`; até lá o corte consta como implementado, não
  como aprovado.
- Rodar `npm run verify:reserved -- --require-list --range origin/main..HEAD`
  antes de publicar, como pede o `AGENTS.md`.
- Rodar `vitest` e `npm run check` em uma máquina com dependências instaladas.
- D1 muda a assinatura pública de `World::spawn`; o inventário de API pública
  de PX-0.3 deve nascer já com `EngineResult<Entity>`.
- O major duplicado de `thiserror` só sai com a atualização de `winit`; propor
  em corte próprio, depois de PX-0.3.
- PX-0.3 (fachada sem tipo emprestado em `prometheus-math`) é o próximo gate.
