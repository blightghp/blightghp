# Legado

> **LEGADO — preservado para rastreabilidade. O [roadmap canônico](../docs/planning/ROADMAP.md),
> as [especificações vigentes](../docs/README.md#especificações-vigentes) e a
> [validação](../docs/quality/VALIDATION.md) são as únicas instruções atuais.**

Aqui fica tudo o que pertence a versões encerradas do projeto — anteriores à
versão publicada `0.9.0` — e as propostas que o roadmap atual substituiu. Nada
neste diretório recebe requisito novo.

## Regra de entrada

| Entra aqui | Fica fora |
| :-- | :-- |
| auditorias e artefatos de ciclos encerrados (`0.4`…`0.8`, migração) | evidência da versão publicada (`0.9`) e do ciclo `0.10`, mesmo suspenso |
| roadmaps, planos e especificações substituídos | contratos vigentes, ainda que de trilha suspensa |

Evidência legada continua sendo **evidência**: `npm run check` ainda verifica a
promoção `0.8` (baseline científica) e o relatório de shadow replay `0.5` a
partir deste diretório. Ela só não é **instrução**.

## Conteúdo

```text
legacy/
├── RELOCATIONS.json          caminho antigo → caminho atual, lido pelos verificadores
├── artifacts/
│   ├── promotion-0.8.json    gate executável da promoção 0.8
│   ├── visual-audit/         auditoria de runtime 0.8 (SwiftShader)
│   └── hardware-audit/       baseline física de GPU 0.8
└── docs/
    ├── audits/               0.4 · 0.5 · 0.6 · 0.7 · 0.8 · migração
    ├── plans/                planos 0.5–0.7
    ├── roadmaps/             roadmaps até a rev. 2 de 0.10
    └── specs/                proposta visual 0.8
```

| Evidência | Ciclo | Verificada por |
| :-- | :-- | :-- |
| [`artifacts/promotion-0.8.json`](artifacts/promotion-0.8.json) | 0.8 | `npm run verify:promotion-0.8` (em `check`) |
| [`artifacts/visual-audit/`](artifacts/visual-audit/README.md) | 0.8 | `npm run verify:runtime-audit` |
| [`artifacts/hardware-audit/`](artifacts/hardware-audit/README.md) | 0.8 | `npm run verify:hardware-audit` |
| [`docs/audits/0.5/AUDIT_0.5_SHADOW.json`](docs/audits/0.5/AUDIT_0.5_SHADOW.json) | 0.5 | `npm run check:shadow-replay` (em `check` e no CI) |
| auditorias [0.4](docs/audits/0.4/) · [0.5](docs/audits/0.5/) · [0.6](docs/audits/0.6/) · [0.7](docs/audits/0.7/) · [0.8](docs/audits/0.8/) · [migração](docs/audits/migration/AUDIT_MIGRATION_BACKLOG.md) | 0.4–0.8 | narrativa dos gates executados |

| Documento substituído | Período/versão | Função histórica | Substituto | Razão do arquivamento | Conteúdo ainda relevante |
| :-- | :-- | :-- | :-- | :-- | :-- |
| [`plans/MIGRATION-0.5.md`](docs/plans/MIGRATION-0.5.md) | 0.5 | migração TypeScript→Rust/Wasm e política inicial de C# | ARCHITECTURE/ENGINE/ROADMAP | migração concluída | oráculo, limites de Pages e decisão de uma fonte Rust |
| [`plans/PLAN-0.6.md`](docs/plans/PLAN-0.6.md) | 0.6 | microetapas L1–L6/relé/TRN | ROADMAP/MODEL | fase promovida | histórico e limites fenomenológicos |
| [`plans/PLAN-0.7.md`](docs/plans/PLAN-0.7.md) | 0.7 | patch AdEx/ABI v5 | ROADMAP/MODEL/ENGINE | fase promovida | contrato do patch e fronteira original 0.8 |
| [`roadmaps/ROADMAP-v0.7.md`](docs/roadmaps/ROADMAP-v0.7.md) | até 0.7 | roadmap ativo anterior | ROADMAP | declarava produto/ABI antigos | princípios e histórico de fases |
| [`roadmaps/ROADMAP-NEXT-v0.8-proposal.md`](docs/roadmaps/ROADMAP-NEXT-v0.8-proposal.md) | proposta 0.8→1.0 | cortes químicos/visuais | ROADMAP e specs | competia com roadmap ativo e ficou defasado após o código v6 | origem dos cortes 0.8 e condições visuais |
| [`specs/VISUAL-SPEC-v0.8-proposal.md`](docs/specs/VISUAL-SPEC-v0.8-proposal.md) | proposta 0.8 | contrato de apresentação inicial | GRAPHICS_SPEC | conteúdo incorporado e ampliado | proveniência, películas, cortes, escalas e química visual |
| [`roadmaps/ROADMAP-v0.10-rev2.md`](docs/roadmaps/ROADMAP-v0.10-rev2.md) | 0.9.0 / ciclo 0.10 | roadmap canônico rev. 2 (21 ago 2026) | ROADMAP rev. 3 | reinício do programa nativo (PADR-001) | estado dos gates Web R10–R12 e governança original |

## Caminhos antigos

Arquivos de evidência citam os caminhos da época em que foram registrados — por
exemplo, `promotion-0.8.json` lista `docs/audits/0.8/…` — e não são editados à
mão. [`RELOCATIONS.json`](RELOCATIONS.json) declara cada mudança de lugar de 3
de dezembro de 2026; os verificadores resolvem os caminhos antigos por ele e um
teste garante que todo destino declarado existe.

## Manutenção

Correções factuais que afetam implementação futura pertencem às fontes
canônicas. O legado só recebe reparo de link, de aviso ou de relocação.
