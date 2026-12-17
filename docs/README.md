# Documentação

A raiz do repositório guarda o perfil público ([README](../README.md)), as
instruções de agentes e a configuração das toolchains. Tudo o mais que é texto
vigente vive aqui; o que pertence a versões encerradas fica em
[`legacy/`](../legacy/README.md).

```text
docs/
├── BRAIN_PRO.md          visão operacional do produto científico e da pilha Web
├── planning/             roadmap canônico, plano PROMETHEUS e web/ (trilha suspensa)
├── specifications/       contratos vigentes (sistema, ciência, Web, gráficos, PROMETHEUS)
├── quality/              validação, automação e critérios de promoção
├── audits/               evidência de gates executados: 0.9 (publicada), 0.10 e PROMETHEUS
├── reviews/              revisões de arquitetura e comparações visuais
└── references/           fontes científicas e técnicas
```

## Começar por aqui

| Se você quer… | Leia |
| :-- | :-- |
| saber o que vem a seguir | [Roadmap canônico](planning/ROADMAP.md) |
| entender o renderizador nativo | [PROMETHEUS](specifications/prometheus/README.md) |
| executar o próximo corte | [Plano PROMETHEUS](planning/PLAN_PROMETHEUS.md) |
| entender o produto científico e a Web | [BRAIN PRO](BRAIN_PRO.md) |
| saber por que o programa nativo reiniciou | [Revisão do reinício](reviews/PROMETHEUS_RESTART_REVIEW_2026-12-03.md) |
| validar uma mudança | [Guia de validação](quality/VALIDATION.md) |

## Especificações vigentes

- [Arquitetura do sistema](specifications/ARCHITECTURE.md)
- [Motor científico](specifications/ENGINE_SPEC.md)
- [Frontend Web](specifications/FRONTEND_SPEC.md)
- [Gráficos e VFX](specifications/GRAPHICS_SPEC.md)
- [Modelo científico](specifications/MODEL_SPEC.md)
- PROMETHEUS: [visão geral](specifications/prometheus/README.md) ·
  [arquitetura](specifications/prometheus/ARCHITECTURE.md) ·
  [decisões](specifications/prometheus/DECISIONS.md) ·
  [tecnologia reservada](specifications/prometheus/RESERVED_TECHNOLOGY.md) ·
  [dependências](specifications/prometheus/DEPENDENCY_POLICY.md) ·
  [léxico](specifications/prometheus/GLOSSARY.md)

## Planejamento

- [Roadmap canônico](planning/ROADMAP.md) — único roadmap ativo.
- [Plano PROMETHEUS](planning/PLAN_PROMETHEUS.md) — contratos de PX-0 a PX-2.
- [Plano 0.10](planning/web/PLAN_0.10.md), [assets realistas](planning/web/PLAN_0.10_ASSET_REALISM.md)
  e [diretivas R10-E](planning/web/NEXT_STAGE_R10_E.md) — trilha Web suspensa, estado preservado.

## Qualidade e automação

- [Validação](quality/VALIDATION.md) — testes, ambientes e critérios de promoção.
- [Automação](quality/AUTOMATION.md) — workflows, bots, agentes e Dependabot;
  fotografia inicial na [auditoria de 2026-09-01](audits/AUTOMATION_AUDIT_2026-09-01.md).

## Evidências

Auditorias da versão publicada e do ciclo atual: [0.9](audits/0.9/) ·
[0.10](audits/0.10/) · [PROMETHEUS](audits/prometheus/). Ciclos encerrados ficam no legado: [0.4](../legacy/docs/audits/0.4/) · [0.5](../legacy/docs/audits/0.5/) · [0.6](../legacy/docs/audits/0.6/) ·
[0.7](../legacy/docs/audits/0.7/) · [0.8](../legacy/docs/audits/0.8/) ·
[backlog de migração](../legacy/docs/audits/migration/AUDIT_MIGRATION_BACKLOG.md).
Revisões visuais e arquiteturais ficam em [reviews](reviews/). Artefatos de gate
ficam em `artifacts/` (0.9 e 0.10) e `legacy/artifacts/` (até 0.8), fora da
documentação narrativa; os scripts que os produzem e verificam estão descritos em
[`scripts/`](../scripts/README.md).

## Referências

- [Referências científicas](references/REFERENCES.md)
- [Referências técnicas do PROMETHEUS](references/prometheus/PRIMARY_REFERENCES.md)

## Histórico

[Legado](../legacy/README.md) preserva versões encerradas e propostas substituídas
para rastreabilidade.
Nada ali substitui o roadmap, as especificações ou a validação vigentes.
