# Revisão de código e arquitetura · reinício do PROMETHEUS

**Data:** 3 de dezembro de 2026 · **Base:** `main` em `b8eeef3`
**Escopo:** workspace `engine/` (agora `prometheus/`), fronteira com
`brain-engine`, documentação do programa nativo e automação que o cobre.
**Fora de escopo:** solver científico e pilha Web.

## 1 · Achados

Severidade: **alto** (quebra a premissa do programa), **médio** (dívida que
cresce), **baixo** (higiene).

| ID | Sev. | Achado | Evidência | Tratamento |
| :-- | :-- | :-- | :-- | :-- |
| RV-01 | alto | três arquiteturas normativas incompatíveis, nenhuma descrevendo os oito crates reais | documentos anteriores, retirados da árvore | PX-0.1: uma arquitetura, um roadmap, um registro de decisões |
| RV-02 | alto | documentação pública detalhava material que deveria ser reservado; licença permissiva sem decisão do titular | documentos anteriores e `NOTICE` do grafo de quadro | [política de tecnologia reservada](../specifications/prometheus/RESERVED_TECHNOLOGY.md), `verify:reserved`, PX-L05 e [licença reservada](../specifications/prometheus/DECISIONS.md#padr-006--licença-reservada) |
| RV-03 | alto | camada violada: `prometheus-window` (descrita como L1) depende de `prometheus-gpu` (L2) | `Cargo.toml` do crate de janela | janela movida para L3 `presentation`; PX-L03 impede regressão |
| RV-04 | médio | quatro crates não herdam os lints do workspace; o perfil estrito (`pedantic`, `unwrap_used`, `float_cmp`) não se aplica a eles | `error`, `math`, `alloc`, `ecs` sem `[lints] workspace = true` | dívida registrada em `LINT_DEBT`; fecha em PX-0.2 |
| RV-05 | médio | tipo emprestado na fachada: `pub struct Vec2(pub glam::Vec2)` e equivalentes | `prometheus-math/src/lib.rs` | PX-0.3 |
| RV-06 | médio | major duplicado: `thiserror` 1.0.69 e 2.0.20 no lock, porque `prometheus-error` fixa `1.0` fora do workspace | `prometheus/Cargo.lock` | PX-0.2 |
| RV-07 | médio | `RenderExtractable` não tinha consumidor, misturava posições (apresentação) com estado e resumia cinco domínios num `u64` | `crates/brain-engine/src/lib.rs` | `prometheus-bridge` com domínios rotulados e sequenciador; o trait científico fica intocado |
| RV-08 | baixo | vocabulário de produto dentro do motor: título padrão “BRAIN PRO — PROMETHEUS Engine” | `prometheus-window` | título agnóstico; PX-L08 |
| RV-09 | baixo | shaders WGSL sem referência no código | `prometheus/shaders/*.wgsl` | consumir em PX-2 ou remover |
| RV-10 | baixo | linguagem promocional contra SIG-013/AST-001 | fases anteriores | fases reescritas por prova observável |
| RV-11 | médio | dívida Web preservada: `src/main.ts` com 2.736 linhas | R11-D | permanece na trilha Web suspensa |

Pontos fortes confirmados: `unsafe` proibido em todo o workspace; grafo de
quadro com capacidade fixa, culling e checksum determinístico; executor `wgpu`
30 com validação de views importadas; ledger de VRAM; testes que retornam
`Result` em vez de `unwrap`; CI em Linux e Windows com Actions presas a SHA.

## 2 · Decisões de método

A revisão produziu três decisões de método:

1. **portas com referência** ([PADR-003](../specifications/prometheus/DECISIONS.md#padr-003--portas-e-implementações-de-referência)):
   o motor público funciona com implementações de referência simples;
2. **disciplina de evidência**: estados de gate, tríade barreira/fence/oráculo,
   recusa antes da reserva de recurso e medição pré-registrada entram na
   [arquitetura](../specifications/prometheus/ARCHITECTURE.md#9--disciplina-de-evidência);
3. **ordem de ataque**: integrar ciência sem GPU antes de qualquer pixel
   (PX-1 antes de PX-2): snapshot, upload e oráculo antes do raster.

## 3 · Gates executados nesta revisão

Máquina: Windows 10 Pro 19045, Rust 1.97.1, Node 26.14. **Sem MSVC Build Tools**
e sem WSL: nenhum binário nativo pôde ser ligado localmente.

| Gate | Resultado | Observação |
| :-- | :-- | :-- |
| `cargo fmt --all -- --check` (em `prometheus/`) | PASSOU | após normalizar finais de linha; o checkout com `core.autocrlf=true` contra `newline_style = "Unix"` faz o gate falhar localmente sem mudança de conteúdo |
| `cargo metadata` / `cargo update -w --offline` | PASSOU | o lock ganhou apenas `prometheus-bridge` |
| `clippy-driver` em modo metadados sobre `prometheus-bridge` (lib e testes), com o perfil estrito do workspace | PASSOU | controle negativo: um `unwrap` plantado é recusado |
| testes de `prometheus-bridge` compilados para `wasm32-unknown-unknown` e executados no Node | PASSOU | controle negativo: uma asserção plantada falsa interrompe o harness |
| `npm run verify:prometheus` | PASSOU | |
| `npm run verify:automation`, `npm run verify:docs` | ver relatório de entrega | |
| `cargo test --workspace --all-targets` e `cargo clippy --workspace --all-targets -D warnings` nativos | **BLOQUEADO** localmente | dependem do linker MSVC; a prova é o job PROMETHEUS do CI |

Nenhum gate bloqueado foi declarado aprovado.
