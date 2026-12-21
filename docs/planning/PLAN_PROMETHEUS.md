# Plano de execução PROMETHEUS · PX-0 a PX-2

**Estado:** vigente desde 3 de dezembro de 2026; revisto em 16 de dezembro de
2026 ([PADR-007](../specifications/prometheus/DECISIONS.md#padr-007--autoria-gráfica-por-meshes-camadas-e-películas)),
subordinado ao [roadmap canônico](ROADMAP.md) · **Arquitetura:**
[PROMETHEUS](../specifications/prometheus/ARCHITECTURE.md)

Cada corte abaixo é um contrato. Um corte só começa com o anterior promovido.

## PX-0.1 · Reorganização em camadas e ponte

| Campo | Conteúdo |
| :-- | :-- |
| problema | três arquiteturas contraditórias; camadas apenas em prosa; ponte científica sem consumidor |
| valor | um programa legível e verificável antes de qualquer pixel novo |
| escopo | `engine/` → `prometheus/crates/<camada>/`; `prometheus-bridge`; `verify_prometheus_layers.js` + teste; CI, Dependabot, auditoria e CODEOWNERS; documentação consolidada e legado |
| fora de escopo | mudança de API existente, dependência externa nova, janela ou shader novo |
| prova | `npm run verify:prometheus`; `npm run verify:automation`; `npm run verify:docs`; `cargo fmt`, `cargo test --workspace --all-targets` e `cargo clippy -D warnings` em `prometheus/` nas duas plataformas do CI |
| segurança | zero dependência nova; ponte sem alocação na admissão; `unsafe` proibido |
| rollback | reverter o commit; nenhum dado migra |
| estado | implementado; ver [revisão](../reviews/PROMETHEUS_RESTART_REVIEW_2026-12-03.md) para os gates executados localmente e os que dependem do CI |

## PX-0.2 · Dívida de lints

| Campo | Conteúdo |
| :-- | :-- |
| problema | `prometheus-error`, `prometheus-math`, `prometheus-alloc` e `prometheus-ecs` não herdam os lints do workspace (pedantic, `unwrap_used`, `float_cmp`…); os testes internos de `alloc` e `ecs` usam `unwrap`; o lock carrega `thiserror` 1.0.69 e 2.0.20 e `prometheus-error` fixa `1.0` fora do workspace |
| valor | fechar a higiene pedântica e determinística da fundação L0/L1 (`AssetIo`, transformações/`Aabb`, arena zero-alloc e arquétipos ECS) antes que a ponte (PX-1) e o substrato de meshes, camadas e películas (PX-2+) se apoiem sobre ela |
| escopo | `[lints] workspace = true` nos quatro crates; testes retornando `Result` como em `prometheus-bridge`; `thiserror` e `bytemuck` pelas dependências do workspace, unificando o major de `thiserror` nos crates do projeto (o `thiserror` 1.0.69 que `winit` puxa por `calloop`, `ndk` e `smithay-client-toolkit` continua no lock e só sai com a atualização de `winit`, fora deste corte) |
| prova | os quatro crates saem de `LINT_DEBT` no verificador (a regra falha se a dívida fechar sem a remoção); clippy pedântico verde; `prometheus-error` deixa de depender de `thiserror` 1.x no lock |
| rollback | por crate |
| estado | implementado em 2026-12-16; `cargo test` e `cargo clippy` nativos `BLOQUEADO` localmente (sem linker MSVC); a prova é o job PROMETHEUS do CI, ainda não executado sobre este corte; ver [auditoria](../audits/prometheus/AUDIT_PX-0.2.md) |

## PX-0.3 · Fachada sem tipo emprestado

| Campo | Conteúdo |
| :-- | :-- |
| problema | `pub struct Vec2(pub glam::Vec2)` expõe o tipo de terceiro pela fachada; a troca de `glam` vira quebra de API, e o PX-005 («nenhum tipo emprestado atravessa a fachada») não tinha verificação mecânica |
| valor | uma fachada estável diante de trocas de implementação, e a DEPP-001 imposta por máquina em vez de por revisão |
| escopo | `prometheus-math`: `Vec2`, `Vec3`, `Vec4`, `Quat`, `Mat3` e `Mat4` com campo privado, `#[repr(transparent)]` e API própria (construtores, acessores, operadores, `try_normalize`, `look_at_rh` e `perspective_rh` devolvendo `Option`); `Transform` (48 B) e `Aabb` (32 B) mantêm o layout; feature `legacy-glam-deref`, desligada por padrão e não habilitada por nenhum membro. `scripts/verify/verify_prometheus_api.js`: inventário determinístico da API pública da fachada contra `prometheus/fixtures/public-api-v1.json`, e a checagem DEPP-001 (`glam` proibido sem exceção; `wgpu`, `winit`, `bytemuck` e `blake3` só nos módulos de `REGISTERED_FACADE_BORROWS`, cada um com motivo e fase de revisão) |
| fora de escopo | refatorar `gpu`, `window`, `ecs` ou `testkit`: os empréstimos registrados são dívida declarada, com revisão em PX-2; crate novo; dependência nova |
| prova | `npm run verify:prometheus-api` com controles negativos (assinatura alterada; `glam::Vec2` reintroduzido na fachada); testes do verificador; testes de layout, `Pod` e bits IEEE de `prometheus-math`; `cargo test` e `cargo clippy` nativos no job PROMETHEUS do CI |
| nota factual | `rustdoc --output-format json` exige `-Z unstable-options` no toolchain estável fixado (1.97.1); habilitá-lo pediria nightly ou `RUSTC_BOOTSTRAP`, ambos vetados. O inventário sai, portanto, de um analisador sintático próprio em Node, sem dependência e sem compilador, que **falha fechado** diante do que não interpreta (macros em posição de item, `#[path]`, `cfg_attr`, predicados `cfg` além de `test` e `feature`, `union`, blocos `extern`). Não é análise semântica: reavaliar quando o formato JSON estabilizar |
| rollback | ligar `legacy-glam-deref` restaura o acesso à API do `glam` por `Deref` (não restaura o campo público nem `From`); um ciclo, depois a feature sai. Reverter o commit restaura os newtypes anteriores |
| estado | implementado em 2026-12-17; `cargo test` e `cargo clippy` nativos `BLOQUEADO` localmente (sem linker MSVC); a prova é o job PROMETHEUS do CI, ainda não executado sobre este corte; ver [auditoria](../audits/prometheus/AUDIT_PX-0.3.md) |

## PX-0.4 · Licença reservada e varredura de termos

| Campo | Conteúdo |
| :-- | :-- |
| entrega | [PADR-006](../specifications/prometheus/DECISIONS.md#padr-006--licença-reservada): `prometheus/LICENSE`, `LicenseRef-PROMETHEUS-Reserved` e `publish = false` em todos os crates; `scripts/verify/verify_reserved_terms.js` |
| prova | `npm run verify:reserved -- --require-list --range origin/main..HEAD` limpo com a lista local; teste do verificador |
| segurança | a lista de termos nunca é versionada; relatórios citam a linha da lista, nunca o termo |
| estado | implementado em 2026-12-03 |

## PX-1 · Ponte · runner científico sem janela

| Campo | Conteúdo |
| :-- | :-- |
| problema | nenhum executável nativo roda a simulação; C-09 continua aberta |
| valor | provar a integração científica antes de assumir risco de GPU |
| escopo | `prometheus/apps/prometheus-probe` ligando `brain-engine` por `path`; adaptador `impl ExtractionPort` com os cinco domínios `state`, `corticothalamic`, `cell_patch`, `chemical`, `cell_spike_events`; roteiro canônico (configuração, estímulo, 60 ticks); relatório canônico com fingerprint por quadro |
| fora de escopo | janela, GPU, shader, `unsafe`, dependência externa nova, alteração em `brain-engine` |
| prova 1 · determinismo | três execuções produzem bytes idênticos do relatório |
| prova 2 · paridade | um teste no workspace raiz lê a mesma fixture e recalcula os cinco hashes por tick com `NeuralSimulation`; os dois workspaces concordam |
| prova 3 · fronteira | quadros adulterados (tick repetido, domínio removido, esquema trocado) são recusados e contados |
| prova 4 · plataforma | Linux e Windows no CI produzem a mesma sequência, ou a divergência é registrada como limite do domínio científico |
| desempenho | tempo de build, simulação e RSS medidos; sem orçamento gráfico |
| segurança | sem rede; entrada apenas da fixture versionada, com schema, tamanho máximo e recusa atômica |
| rollback | remover `apps/prometheus-probe` e a fixture |

## PX-2 · Primeira Luz · substrato agnóstico de meshes, camadas e películas

| Campo | Conteúdo |
| :-- | :-- |
| problema | o motor não tem um quadro honesto nem os contratos de substrato visual (`MeshAsset`, `LayerStack`, `MaterialFilm`): o executor existe, mas nenhum passe real |
| valor | primeiro pixel nativo com orçamento, proveniência, ciclo de vida e arquitetura industrial (meshes, camadas e películas, sem desenho anatômico em código) provados desde a origem |
| escopo | contratos agnósticos em L3 (`MeshAsset` indexado com hash e `Aabb`, `LayerStack` com ordem/visibilidade/opacidade/proveniência e `MaterialFilm` com perfil esquemático e película base, respeitando `PX-L08`); `apps/prometheus-viewer`; passes `depth prepass → matéria/película → luz → composição → tone mapping` declarados no grafo; carga fail-closed de fixture de malha canônica sintética mínima de calibração; câmera orbital; selo de proveniência; captura *offscreen* |
| fora de escopo | anatomia, catálogo, geradores procedurais de cena/anatomia em código, corte geométrico, translucidez avançada, componentes reservados |
| microfases | **PX-2.1** contratos `MeshAsset`/`LayerStack`/`MaterialFilm` + carga fail-closed da fixture com `VramLedger`; **PX-2.2** grafo de cinco passes + shaders WGSL agnósticos; **PX-2.3** `apps/prometheus-viewer`, câmera/teclado, selo e captura *offscreen* |
| prova 1 · ciclo de vida | abrir, redimensionar, minimizar, restaurar e fechar; ledger de VRAM volta a zero; três execuções geram o mesmo trace normalizado |
| prova 2 · mesh e fronteira | hash de vértices/índices/atributos da fixture de malha estável entre plataformas; entradas corrompidas ou acima da cota falham antes de reservar buffer GPU (`SEC-023`) |
| prova 3 · imagem e fallback | captura *offscreen* comparada a referência por envelope perceptual declarado por backend; reversão atômica da película base para `schematic`; adaptador de software no CI, GPU física em auditoria |
| prova 4 · orçamento | draws, triângulos, bytes e ms por passe e por camada abaixo dos tetos declarados no mesmo corte |
| prova 5 · acessibilidade | equivalente textual do selo/camadas ativas e controles de câmera por teclado |
| rollback | remover `apps/prometheus-viewer` e os módulos novos de L3; o executor continua testado isoladamente |

## Depois de PX-2

PX-3 (ingestão de meshes anatômicos, proxies estanques de tampa e pilha de
camadas vinculada ao catálogo/vascular) a PX-6 recebem contrato detalhado neste
plano apenas quando PX-2 for promovido. As microfases (`PX-3.1..3.4`,
`PX-4.1..4.3`), perguntas e provas de saída já estão fixadas no
[roadmap](ROADMAP.md#microfases-de-implementação-px-0-a-px-4).
