# Roadmap canônico · PROMETHEUS e BRAIN PRO

**Revisão:** 3 · 3 de dezembro de 2026 · reinício do programa nativo
**Revisão anterior:** [rev. 2, 21 de agosto de 2026](../../legacy/docs/roadmaps/ROADMAP-v0.10-rev2.md)

**Trilha ativa:** PROMETHEUS · **Fase atual:** PX-0 · Reinício · **Próximo gate:** PX-0.2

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
| **PX-2 · Primeira Luz** | o motor desenha um quadro honesto? | janela, superfície e profundidade; grafo `prepass → matéria → luz → composição → tone mapping`; geometria canônica com hash; ledger de VRAM volta a zero; selo de proveniência visível | planejado |
| **PX-3 · Atlas** | a anatomia nativa é a mesma da Web? | camada `product`; superfície procedural portada com o mesmo hash de geometria da Web; catálogo e topologia vascular espelhados por schema versionado; seleção; corte geométrico com tampa | planejado |
| **PX-4 · Matéria** | o tecido tem volume sem mentir? | umidade, translucidez e camadas descascáveis como `DECORATION`; perfis `baseline`/`enhanced`/`cinema` com p95 medido; matriz de vistas contra as referências de R10-E | planejado |
| **PX-5 · Escala** | o motor continua leve com cenas maiores? | orçamento de quadro e memória mantido numa GPU modesta; cada capacidade nova entra por porta com implementação de referência pública, paridade e orçamento; nenhuma regressão de PX-2…PX-4 | condicionado |
| **PX-6 · Fogo · 1.0** | o motor pode ser entregue? | decisão de host (Tauri × executável) com medição; C-09 fechada; build reproduzível e assinável; matriz de ambientes; acessibilidade; auditoria Web × nativo | condicionado |

### PX-0 · Reinício — cortes

| Corte | Entrega | Estado |
| :-- | :-- | :-- |
| PX-0.1 | workspace em camadas, `prometheus-bridge`, verificador de camadas, documentação consolidada | implementado em 2026-12-03; aguarda CI nativo |
| PX-0.2 | `error`, `math`, `alloc` e `ecs` herdam `[lints] workspace = true` sem `unwrap`/`expect`/`panic` | próximo |
| PX-0.3 | fachada sem tipo emprestado: `prometheus-math` deixa de expor `glam` em campo público; checker de API pública | planejado |
| PX-0.4 | [licença reservada](../specifications/prometheus/DECISIONS.md#padr-006--licença-reservada) e `verify:reserved` com lista local de termos | implementado em 2026-12-03 |

## Trilha Web · manutenção

O estado das etapas Web é preservado, não descartado.

| Gate | Estado preservado | Situação |
| :-- | :-- | :-- |
| R10-E · luz/materialidade | evidência física fechada; promoção pendente | suspenso |
| R10-F · UI/interação | parcial incorporada (UI-031/032/033/034/037) | suspenso |
| R10-H · asset dormente | planejado | suspenso |
| R10-G · captura/GIF schema 4 | planejado | suspenso |
| R10-P · promoção 0.10 | planejado | suspenso |
| R11 · estabilização 1.0 Web | planejado; inclui eliminar ou aceitar os 17 avisos transitivos de GTK3/Tauri | absorvido por PX-6 no que toca a release e supply chain |
| R12 · experimentos 1.1 | backlog | sem data |

Os contratos detalhados continuam em [PLAN_0.10](web/PLAN_0.10.md) e
[PLAN_0.10_ASSET_REALISM](web/PLAN_0.10_ASSET_REALISM.md). Retomar qualquer gate Web
exige nova revisão deste roadmap.

## Auditoria obrigatória por corte

| Dimensão | Evidência mínima |
| :-- | :-- |
| funcional | testes, fixture/replay e, quando houver ciência, comparação dos hashes |
| fronteira | `npm run verify:prometheus` e revisão de API pública |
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
