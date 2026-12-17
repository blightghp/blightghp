# Roadmap canônico · PROMETHEUS e BRAIN PRO

**Revisão:** 4 · 16 de dezembro de 2026 · reorientação gráfica para meshes, camadas e películas ([PADR-007](../specifications/prometheus/DECISIONS.md#padr-007--autoria-gráfica-por-meshes-camadas-e-películas))
**Revisões anteriores:** rev. 3 (3 de dezembro de 2026, reinício do programa nativo) · [rev. 2, 21 de agosto de 2026](../../legacy/docs/roadmaps/ROADMAP-v0.10-rev2.md)

**Trilha ativa:** PROMETHEUS · **Fase atual:** PX-0 · Reinício · **Próximo gate:** promoção de PX-0 pelo CI nativo (`Rust · PROMETHEUS`, Linux e Windows)

**BRAIN PRO Web:** `0.9.0` publicado, baseline científica `0.8`, trilha em
manutenção ([PADR-004](../specifications/prometheus/DECISIONS.md#padr-004--trilha-web-em-manutenção))

Este é o único roadmap ativo. O [plano PROMETHEUS](PLAN_PROMETHEUS.md) detalha
os cortes; decisões ficam no [registro](../specifications/prometheus/DECISIONS.md);
roadmaps anteriores ficam em [`docs/legacy`](../../legacy/README.md).

## Norte

Construir, em Rust e com provas públicas, um renderizador nativo que apresente o
BRAIN PRO com materialidade, escala e proveniência — sem nunca tocar na ciência,
sem depender de código que não pode ser publicado e sem confundir beleza com
evidência.

O BRAIN PRO continua sendo um simulador local-first, determinístico, educacional
e experimental. Não é instrumento clínico, diagnóstico ou prognóstico.

## Governança

1. **WIP 1.** Um corte em implementação por vez, na trilha ativa.
2. A trilha Web aceita, em paralelo, apenas segurança, dependências, correções e
   as automações de perfil; nunca uma funcionalidade nova.
3. Precedência factual: código → testes/fixtures → manifests → auditorias →
   especificações → roadmap → planos/backlogs.
4. Todo corte declara problema, valor, escopo, fora de escopo, prova, segurança,
   desempenho e rollback — e só é promovido com auditoria.
5. `brain-engine` é a única fonte de equações, estado científico, RNG, eventos,
   solvers, hashes e replay.
6. Todo objeto visual declara `STATE`, `TOPOLOGY` ou `DECORATION`.
7. Material reservado nunca entra no repositório; ver
   [tecnologia reservada](../specifications/prometheus/RESERVED_TECHNOLOGY.md).
8. Um crate nasce por isolamento mensurável de risco, compilação, ownership ou
   reúso — nunca para materializar um catálogo.
9. O desenho gráfico realista usa **meshes**, **pilha de camadas** e **películas**
   declarativas ([PADR-007](../specifications/prometheus/DECISIONS.md#padr-007--autoria-gráfica-por-meshes-camadas-e-películas));
   anatomia nunca é esculpida em código (geometria sintética serve apenas a
   calibração e fallback atômico).

## Estado verdadeiro

| Eixo | Estado | Evidência/limite |
| :-- | :-- | :-- |
| ciência | `brain-engine`, passo fixo, replay e cinco hashes | fixtures e ambientes promovidos |
| Web | seis vistas, ABI/snapshot `8`, R10-D promovido, R10-E/R10-F parciais | [auditorias 0.10](../audits/0.10/) |
| PROMETHEUS | nove crates em cinco camadas; ponte fail-closed; grafo de quadro e executor `wgpu` 30 | [visão geral](../specifications/prometheus/README.md) |
| integração nativa | inexistente: nenhum executável liga `brain-engine` | fecha em PX-1 (headless) e PX-6 (host) |
| contradição C-09 | Tauri publica apenas schema | só fecha em PX-6 |

## Fases

```mermaid
flowchart LR
    P0["PX-0<br/>Reinício"] --> P1["PX-1<br/>Ponte"] --> P2["PX-2<br/>Primeira Luz"]
    P2 --> P3["PX-3<br/>Atlas"] --> P4["PX-4<br/>Matéria"] --> P5["PX-5<br/>Escala"] --> P6["PX-6<br/>Fogo · 1.0"]
```

| Fase | Pergunta | Prova de saída | Estado |
| :-- | :-- | :-- | :-- |
| **PX-0 · Reinício** | o programa tem uma arquitetura só, verificável? | camadas físicas, PX-L01…L08 no CI, ponte com BR-001…006 testada, dívida de lints e fachada fechada | em andamento |
| **PX-1 · Ponte** | o motor recebe a ciência sem tocá-la? | runner sem janela liga `brain-engine`, publica os cinco domínios, admite 60 quadros e reproduz a mesma sequência de fingerprints em três execuções e duas plataformas | planejado |
| **PX-2 · Primeira Luz** | o motor desenha um quadro honesto sobre o substrato de meshes, camadas e películas? | janela, superfície e profundidade; contratos agnósticos de `MeshAsset`, `LayerStack` e `MaterialFilm` (L3) provados sobre fixture de malha canônica com hash (zero gerador anatômico em código); grafo `prepass → matéria/película → luz → composição → tone mapping`; ledger de VRAM volta a zero; selo de proveniência visível | planejado |
| **PX-3 · Atlas** | a anatomia entra por meshes auditados e camadas estruturadas, sem desenho em código? | fronteira de produto; pipeline fail-closed de ingestão de meshes anatômicos (manifesto, licença, SHA-256, UVs, atributos assados, LODs, vasos agrupados por classe com índice de segmento e proxies estanques de tampa — zero anatomia procedural em código); pilha de camadas visuais isoláveis/descascáveis vinculada 100% ao catálogo e topologia vascular versionados; seleção; corte geométrico com tampa | planejado |
| **PX-4 · Matéria** | as películas dão volume e realismo aos meshes e camadas sem mentir? | compositor declarativo de películas (tecido, microrrelevo *tileable*, umidade/serosidade, translucidez subsuperficial por espessura assada e película triplanar de face de seção) com fallback esquemático atômico e classe explícita (`DECORATION`/`TOPOLOGY`/`STATE`); perfis `baseline`/`enhanced`/`cinema` com p95 medido; matriz de vistas contra as referências de R10-E | planejado |
| **PX-5 · Escala** | o motor continua leve com pacotes maiores de meshes, camadas e películas? | streaming/compressão/culling de meshes, instancing por camada e orçamento de películas mantidos numa GPU modesta; cada capacidade nova entra por porta com implementação de referência pública, paridade e orçamento; nenhuma regressão de PX-2…PX-4 | condicionado |
| **PX-6 · Fogo · 1.0** | o motor pode ser entregue? | decisão de host (Tauri × executável) com medição; C-09 fechada; empacotamento auditável de manifestos/meshes, build reproduzível e assinável; matriz de ambientes; acessibilidade; auditoria Web × nativo | condicionado |

### Microfases de implementação (PX-0 a PX-4)

#### PX-0 · Reinício — cortes

| Corte | Entrega | Estado |
| :-- | :-- | :-- |
| PX-0.1 | workspace em camadas, `prometheus-bridge`, verificador de camadas, documentação consolidada | implementado em 2026-12-03; aguarda CI nativo |
| PX-0.2 | `error`, `math`, `alloc` e `ecs` herdam `[lints] workspace = true` sem `unwrap`/`expect`/`panic`, consolidando a fundação L0/L1 que sustentará falhas `AssetIo`, `Aabb`/transformações de meshes, arena zero-alloc e arquétipos `Mesh + Layer + MaterialFilm` | implementado em 2026-12-16; aguarda CI nativo ([auditoria](../audits/prometheus/AUDIT_PX-0.2.md)) |
| PX-0.3 | fachada sem tipo emprestado: `prometheus-math` deixa de expor `glam` (tipos opacos com campo privado, API própria e `Option` nos construtores falíveis); verificador de API pública com inventário versionado e empréstimos registrados | implementado em 2026-12-17; aguarda CI nativo ([auditoria](../audits/prometheus/AUDIT_PX-0.3.md)) |
| PX-0.4 | [licença reservada](../specifications/prometheus/DECISIONS.md#padr-006--licença-reservada) e `verify:reserved` com lista local de termos | implementado em 2026-12-03 |

Os quatro cortes de PX-0 estão implementados e nenhum corte de implementação
resta na fase. **PX-0 é promovida — e PX-1.1 pode abrir — quando o job de CI
`Rust · PROMETHEUS` (Linux e Windows) passa sobre eles**: é a única condição
pendente, pois `cargo test` e `cargo clippy` nativos só têm veredito no CI. Até
lá, vale o WIP 1: nenhum corte de PX-1 começa.

#### PX-1 a PX-4 — microfases reorientadas ([PADR-007](../specifications/prometheus/DECISIONS.md#padr-007--autoria-gráfica-por-meshes-camadas-e-películas))

| Microfase | Entrega verificável | Dependência |
| :-- | :-- | :-- |
| PX-1.1 | `apps/prometheus-probe` ligando `brain-engine` e adaptador `ExtractionPort` dos cinco domínios | PX-0 promovida |
| PX-1.2 | prova de determinismo (3 execuções), paridade com o workspace raiz, fronteira fail-closed e CI Linux/Windows | PX-1.1 |
| PX-2.1 | contratos agnósticos `MeshAsset`, `LayerStack` e `MaterialFilm` em L3 (`PX-L08`) + carga fail-closed de fixture canônica de malha com hash e `VramLedger` | PX-1 promovida |
| PX-2.2 | passes `depth prepass → matéria/película → luz → composição → tone mapping` declarados no grafo e shaders WGSL agnósticos consumidos | PX-2.1 |
| PX-2.3 | `apps/prometheus-viewer`, câmera orbital/teclado, selo de proveniência, captura *offscreen* por envelope e ciclo de vida com VRAM zerada | PX-2.2 |
| PX-3.1 | pipeline e manifesto fail-closed de **meshes**, LODs e *proxies estanques* de corte (`AST-037/038`, `SEC-023`), sem geração anatômica em código | PX-2 promovida |
| PX-3.2 | vínculo fechado **mesh ↔ catálogo anatômico / topologia vascular** agrupada por classe com índice de segmento para picking em 1 draw por classe | PX-3.1 |
| PX-3.3 | **pilha de camadas visuais** (*layer stack*) isoláveis e descascáveis com contexto residual, equivalente textual e invariância dos cinco hashes | PX-3.2 |
| PX-3.4 | **corte geométrico** planar e em laje operando sobre os *proxies estanques* dedicados, sem truncamento silencioso e dentro do orçamento | PX-3.3 |
| PX-4.1 | manifesto e compositor declarativo de **películas** (*material films*) com reversão atômica para a película `schematic` e zero recompilação por quadro | PX-3 promovida |
| PX-4.2 | películas de tecido úmido (`clearcoat`), microrrelevo *tileable*, translucidez subsuperficial por espessura assada e película triplanar de face de seção | PX-4.1 |
| PX-4.3 | governador `baseline`/`enhanced`/`cinema` com p95 medido, matriz multi-ângulo/acessível contra referências de R10-E e auditoria dos cinco hashes | PX-4.2 |

## Trilha Web · manutenção

O estado das etapas Web é preservado, não descartado.

| Gate | Estado preservado | Situação |
| :-- | :-- | :-- |
| R10-E · luz/materialidade | evidência física fechada; promoção pendente | suspenso |
| R10-F · UI/interação | parcial incorporada (UI-031/032/033/034/037) | suspenso |
| R10-H · pipeline de meshes, camadas e películas | planejado (base para qualquer retomada de realismo Web, conforme `ARC-028`) | suspenso |
| R10-G · captura/GIF schema 4 | planejado | suspenso |
| R10-P · promoção 0.10 | planejado | suspenso |
| R11 · estabilização 1.0 Web | planejado; inclui eliminar ou aceitar os 17 avisos transitivos de GTK3/Tauri | absorvido por PX-6 no que toca a release e supply chain |
| R12 · experimentos 1.1 | backlog | sem data |

Os contratos detalhados continuam em [PLAN_0.10](web/PLAN_0.10.md) e
[PLAN_0.10_ASSET_REALISM](web/PLAN_0.10_ASSET_REALISM.md). Retomar qualquer gate Web
exige nova revisão deste roadmap e obedece a `ARC-028` / `PADR-007` (evoluções de
realismo entram por meshes, camadas e películas, nunca por expansão de geometria
anatômica em código).

## Auditoria obrigatória por corte

| Dimensão | Evidência mínima |
| :-- | :-- |
| funcional | testes, fixture/replay e, quando houver ciência, comparação dos hashes |
| fronteira | `npm run verify:prometheus`, `npm run verify:prometheus-api` (inventário de API pública) e revisão de API pública |
| segurança | entradas, limites, dependências/licenças/advisories, segredos, `unsafe`, rollback |
| desempenho | ambiente, aquecimento, amostras, p50/p95, CPU/GPU/memória/build |
| visual | matriz de vistas, referências atribuídas, captura anterior, limites epistemológicos |
| acessibilidade | teclado/foco, equivalente textual, contraste/monocromia, movimento reduzido |
| documentação | roadmap, plano, especificação e auditoria sem status concorrente |

## Riscos transversais

| Risco | Indicador | Mitigação |
| :-- | :-- | :-- |
| documentação divergir | status duplicado ou link quebrado | roadmap único + `verify:docs` |
| segunda ciência | equação no motor, em shader ou no adaptador | PX-001, PX-L04, paridade de hashes |
| vazamento de material reservado | nome, algoritmo, medição ou caminho reservado em PR | `verify:reserved`, PX-L05, revisão |
| escopo de motor excessivo | crate sem corte, WIP paralelo | WIP 1; fase só abre com a anterior promovida |
| realismo parecer validação | captura sem classe ou limite | selo de proveniência obrigatório desde PX-2 |
| CI sem GPU | testes de GPU ignorados silenciosamente | testes GPU marcados e reportados como `BLOQUEADO`, nunca como `PASSOU` |
| ambiente local sem linker | gates nativos impossíveis localmente | relatar o gate como não executado; CI é a prova |

## Definição global de pronto

Uma fase só é promovida quando código, contratos, testes, fronteiras, segurança,
desempenho, visualidade, acessibilidade, rollback e documentação concordam; os
hashes científicos não mudaram; e não existe efeito visual sem classe de
proveniência.

Especificações vigentes: [arquitetura do sistema](../specifications/ARCHITECTURE.md) ·
[PROMETHEUS](../specifications/prometheus/ARCHITECTURE.md) ·
[motor científico](../specifications/ENGINE_SPEC.md) ·
[frontend](../specifications/FRONTEND_SPEC.md) ·
[gráficos](../specifications/GRAPHICS_SPEC.md) ·
[modelo](../specifications/MODEL_SPEC.md) ·
[validação](../quality/VALIDATION.md).
