# PROMETHEUS

> *Roubar o fogo é fácil. Difícil é provar de onde ele veio.*

PROMETHEUS é um renderizador pequeno que escrevo nas horas vagas, em Rust e
`wgpu`. O objetivo é ser **leve e econômico**: rodar bem em GPU modesta,
gastar pouca memória e não desperdiçar nenhum quadro. Ele apresenta estados
publicados por uma simulação determinística — primeiro o BRAIN PRO — sem nunca
escrever nela.

> *Based on an in-development technology. All rights reserved.*
> Veja a [licença](../../../prometheus/LICENSE) e a
> [política de tecnologia reservada](RESERVED_TECHNOLOGY.md).

**Revisão do programa:** reinício de 3 de dezembro de 2026 ([PADR-001](DECISIONS.md#padr-001--reinício-e-workspace-em-camadas)).
**Fase atual:** PX-0 · Reinício (próximo gate: promoção pelo CI nativo; PX-0.1 a PX-0.4 implementados). **Próxima:** PX-1 · Ponte.

## Em uma tela

| Pergunta | Resposta |
| :-- | :-- |
| o que é | um renderizador de hobby, leve, determinístico onde importa e auditável sempre |
| o que não é | ciência, instrumento clínico ou vitrine de efeitos |
| onde está | [`prometheus/`](../../../prometheus/README.md) — workspace Cargo independente |
| como se prova | `npm run verify:prometheus` e `npm run verify:prometheus-api` + `cargo fmt`, `cargo test`, `cargo clippy` dentro de `prometheus/` |
| como cresce | fases PX-0…PX-6, uma de cada vez, cada uma com prova observável e rollback |
| licença | todos os direitos reservados; leitura permitida, uso exige autorização |

## Estado verificável

| Crate | Camada | Papel | Estado |
| :-- | :-- | :-- | :-- |
| `prometheus-error` | L0 | taxonomia de erros | existente; lints do workspace herdados (PX-0.2) |
| `prometheus-math` | L0 | vetores, matrizes, transformações | existente; lints herdados (PX-0.2); tipos próprios sem `glam` na API pública (PX-0.3) |
| `prometheus-alloc` | L0 | arena de quadro com duas extremidades | existente; lints herdados (PX-0.2) |
| `prometheus-ecs` | L1 | ECS por arquétipos | existente; lints herdados (PX-0.2) |
| `prometheus-bridge` | L1 | porta de extração e sequenciador fail-closed | **novo em PX-0** |
| `prometheus-render-graph` | L2 | planejador de quadro determinístico | existente |
| `prometheus-gpu` | L2 | executor `wgpu` 30 e ledger de VRAM | existente |
| `prometheus-window` | L3 | janela e cronômetro de quadro | existente; agora agnóstico de produto |
| `prometheus-core` | L4 | fachada pública única | existente; reexporta a ponte |

Ainda **não** existe executável nativo, ligação com `brain-engine`, ingestão
nativa de meshes/camadas/películas ou captura nativa. O GIF publicado no perfil
documenta somente o Web/Fallback.

## Mapa

| Documento | Função |
| :-- | :-- |
| [Arquitetura](ARCHITECTURE.md) | princípios PX-*, camadas, ponte, portas, determinismo, pipeline alvo |
| [Decisões](DECISIONS.md) | PADR-001…007 |
| [Tecnologia reservada](RESERVED_TECHNOLOGY.md) | o que pode e o que nunca pode aparecer neste repositório |
| [Plano de execução](../../planning/PLAN_PROMETHEUS.md) | contratos de PX-0, PX-1 e PX-2 |
| [Roadmap canônico](../../planning/ROADMAP.md) | sequência global e governança |
| [Política de dependências](DEPENDENCY_POLICY.md) | supply chain, licenças e advisories |
| [Léxico](GLOSSARY.md) | termos e proibições de discurso |
| [Revisão do reinício](../../reviews/PROMETHEUS_RESTART_REVIEW_2026-12-03.md) | achados de código e arquitetura que motivaram o reinício |
| [Referências primárias](../../references/prometheus/PRIMARY_REFERENCES.md) | Cargo, Rust e `wgpu` |
