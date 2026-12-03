# Plano de execução PROMETHEUS · PX-0 a PX-2

**Estado:** vigente desde 3 de dezembro de 2026, subordinado ao
[roadmap canônico](ROADMAP.md) · **Arquitetura:**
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
| problema | `prometheus-error`, `prometheus-math`, `prometheus-alloc` e `prometheus-ecs` não herdam os lints do workspace (pedantic, `unwrap_used`, `float_cmp`…); os testes internos de `alloc` e `ecs` usam `unwrap`; o lock carrega `thiserror` 1.0.69 e 2.0.20 porque `prometheus-error` fixa `1.0` |
| escopo | `[lints] workspace = true` nos quatro crates; testes retornando `Result` como em `prometheus-bridge`; `thiserror` e `bytemuck` pelas dependências do workspace, eliminando o major duplicado |
| prova | os quatro crates saem de `LINT_DEBT` no verificador (a regra falha se a dívida fechar sem a remoção); clippy pedântico verde |
| rollback | por crate |

## PX-0.3 · Fachada sem tipo emprestado

| Campo | Conteúdo |
| :-- | :-- |
| problema | `pub struct Vec2(pub glam::Vec2)` expõe o tipo de terceiro pela fachada; a troca de `glam` vira quebra de API |
| escopo | campos privados, construtores e acessores próprios; inventário da API pública por `rustdoc` JSON versionado como fixture |
| prova | fixture de API pública; mudança de assinatura sem atualizar a fixture reprova o CI |
| rollback | manter os newtypes antigos atrás de *feature* por um ciclo |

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

## PX-2 · Primeira Luz

| Campo | Conteúdo |
| :-- | :-- |
| problema | o motor não tem um quadro honesto: o executor existe, mas nenhum passe real |
| valor | primeiro pixel nativo com orçamento, proveniência e ciclo de vida provados |
| escopo | `apps/prometheus-viewer`; passes `depth prepass → matéria → luz → composição → tone mapping` declarados no grafo; geometria canônica sintética com hash; câmera orbital; selo de proveniência; captura *offscreen* |
| fora de escopo | anatomia, catálogo, corte geométrico, translucidez, componentes reservados |
| prova 1 · ciclo de vida | abrir, redimensionar, minimizar, restaurar e fechar; ledger de VRAM volta a zero; três execuções geram o mesmo trace normalizado |
| prova 2 · geometria | hash de vértices/índices da geometria canônica estável entre plataformas |
| prova 3 · imagem | captura *offscreen* comparada a referência por envelope perceptual declarado por backend; adaptador de software no CI, GPU física em auditoria |
| prova 4 · orçamento | draws, triângulos, bytes e ms por passe abaixo dos tetos declarados no mesmo corte |
| prova 5 · acessibilidade | equivalente textual do selo e controles de câmera por teclado |
| rollback | remover `apps/prometheus-viewer`; o executor continua testado isoladamente |

## Depois de PX-2

PX-3 a PX-6 recebem contrato neste plano apenas quando PX-2 for promovido. As
perguntas e provas de saída já estão fixadas no [roadmap](ROADMAP.md#fases).
