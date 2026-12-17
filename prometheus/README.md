# `prometheus/` · um renderizador pequeno

PROMETHEUS é um projeto pessoal: um renderizador nativo que escrevo nas horas
vagas, em Rust e `wgpu`. A meta é modesta e teimosa — ser **leve e econômico**,
rodar bem em GPU comum, gastar pouca memória e explicar cada pixel que desenha.

> *Based on an in-development technology. All rights reserved.*
> Código publicado para leitura; uso, cópia e redistribuição exigem autorização.
> Ver [LICENSE](LICENSE).

A [arquitetura](../docs/specifications/prometheus/ARCHITECTURE.md) é normativa; o
[roadmap](../docs/planning/ROADMAP.md) diz o que vem a seguir.

```text
prometheus/
├── crates/
│   ├── foundation/    L0  prometheus-error · prometheus-math · prometheus-alloc
│   ├── substrate/     L1  prometheus-ecs · prometheus-bridge
│   ├── gpu/           L2  prometheus-render-graph · prometheus-gpu
│   ├── presentation/  L3  prometheus-window
│   └── facade/        L4  prometheus-core
├── shaders/               WGSL do motor
└── apps/              L5  binários (a partir de PX-1)
```

Um crate só depende de camadas menores ou da mesma camada. Somente `apps/`
pode ligar `brain-engine`. Essas regras são verificadas, não sugeridas, e a API
pública de `prometheus-core` também: nenhum tipo de `glam` a atravessa, e os
demais empréstimos estão registrados em `fixtures/public-api-v1.json`.

```bash
npm run verify:prometheus
npm run verify:prometheus-api
```

## Gates

```bash
cd prometheus
cargo fmt --all -- --check
cargo test --workspace --all-targets --locked
cargo clippy --workspace --all-targets --locked -- -D warnings
```

No Windows, um checkout com `core.autocrlf=true` precisa de
`cargo fmt --all -- --check --config newline_style=Windows`, como no CI. Os
testes nativos exigem o linker da plataforma (MSVC no Windows).

## Regras da casa

- Novo crate: diretório `crates/<camada>/<nome>` com o mesmo nome do pacote,
  `[lints] workspace = true`, `license.workspace = true` e
  `publish.workspace = true`.
- Nova dependência: [política de dependências](../docs/specifications/prometheus/DEPENDENCY_POLICY.md)
  e lockfile no mesmo commit.
- Mudou a API pública de `prometheus-core`: regenere o inventário com
  `node scripts/verify/verify_prometheus_api.js --write` e revise o diff da
  fixture no mesmo commit; o verificador se recusa a gravar enquanto houver tipo
  de terceiro fora da tabela de empréstimos registrados.
- Material reservado nunca entra aqui:
  [tecnologia reservada](../docs/specifications/prometheus/RESERVED_TECHNOLOGY.md).
  Dependências `git` ou `path` para fora do repositório são recusadas.
- Contribuições externas não são aceitas sem acordo escrito prévio.
