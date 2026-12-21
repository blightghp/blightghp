# BRAIN PRO · visão operacional

O **BRAIN PRO** é um caderno de aprendizagem executável sobre cérebro, modelagem
matemática e sistemas. Um motor determinístico em Rust/Wasm calcula; uma leitura
espacial em Three.js apresenta. O que é cálculo, o que é visualização e o que
ainda é hipótese permanecem separados.

[Abrir o experimento](https://blightghp.github.io/blightghp/) ·
[roadmap](planning/ROADMAP.md) · [PROMETHEUS](specifications/prometheus/README.md)

## Estado

| Frente | Situação |
| :-- | :-- |
| produto | `0.9.0` publicado; baseline científica/computacional `0.8` promovida |
| ciência | replay determinístico, ABI v8 e cinco hashes independentes |
| Web | seis vistas sincronizadas por Worker Rust/Wasm; trilha em manutenção desde 3 dez 2026 |
| interação | R10-F parcial: modos Guiado/Explorador/Laboratório, paleta de comandos, foco/contexto anatômico, selo de proveniência |
| anatomia visual | catálogo 1.2.0, vascular topológico, superfície procedural determinística |
| apresentação | perfis `baseline`, `enhanced` e `cinema`, com orçamento medido em GPU física |
| último gate visual | R10-E com evidência física fechada em 28 ago 2026; promoção suspensa |
| artefato publicado | `assets/brain.gif` + `assets/brain-gif.json`: 60 quadros, seis vistas, proveniência verificável do Web/Fallback |
| renderizador nativo | **PROMETHEUS** em `prometheus/`: fase PX-0 · Reinício; ainda sem executável que ligue a ciência |

## O que existe

- motor Rust/Wasm em Worker, passo fixo, replay determinístico, ABI v8 e cinco hashes;
- rede procedural, coluna L1–L6, circuito relé–TRN, patch AdEx de 12 células e cabo passivo;
- vistas WebGL2: **Visão Geral**, **Lâminas**, **Célula**, **Neurônio**, **Eletricidade** e **Sinapse**;
- testes de contrato, segurança, acessibilidade, desempenho, captura e invariância científica;
- workspace nativo PROMETHEUS com nove crates em cinco camadas, contrato de ponte
  fail-closed e executor `wgpu` 30.

## Arquitetura

```text
pergunta de estudo
      ↓
brain-engine (Rust: estado, equações, unidades, limites e hashes)   [GFX-001 · intocável]
      ├── brain-wasm → Web Worker → snapshot ABI v8 → TypeScript → Three.js     [ativo]
      └── prometheus/apps (PX-1) → ExtractionPort → FrameSequencer               [planejado]
                └── meshes · camadas · películas → render graph → wgpu 30 → janela [PX-2..PX-4]
```

O navegador não replica equações: apresenta estados publicados. O renderizador
nativo seguirá a mesma regra pela [ponte](specifications/prometheus/ARCHITECTURE.md#5--contrato-de-ponte).

## Contratos de sincronização

| Fronteira | Fonte de verdade | Verificação |
| :-- | :-- | :-- |
| ciência → Web | `brain-engine` publica snapshots somente leitura; `brain-wasm` os expõe na ABI v8 | `npm run check` e `npm run test:wasm-browser`; os cinco hashes separam mudança visual de mudança científica |
| Rust/Wasm → `src/wasm` | bindings gerados e versionados, nunca editados à mão | `npm run build:wasm` |
| captura → perfil | `assets/brain.gif` e `assets/brain-gif.json` formam um par: bytes, commit, ABI, hashes e quadros por vista | `npm run verify:brain-gif`; o workflow de GIF recompila, captura, atualiza o selo `?v=` e abre PR |
| nativo → GIF | `prometheus/**` não integra os filtros do workflow de captura | mudanças em PROMETHEUS não renovam o GIF: a mídia Web nunca é prova do renderizador nativo |
| ciência → PROMETHEUS | `prometheus-bridge` define porta somente leitura e admissão fail-closed | testes de contrato BR-001…006; paridade de hashes entra em PX-1 |

## Limites

O projeto é didático e experimental. Ritmo do circuito, classes celulares,
vascularização e anatomia são fenomenológicos ou ilustrativos; não formam atlas
calibrado, simulação clínica ou reprodução digital do Kandel. Realismo visual
não é evidência biológica.

## Executar

```bash
npm ci
npm run dev
```

Gates Web e científicos:

```bash
npm run check
cargo test --locked --workspace
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo check --locked -p brain-wasm --target wasm32-unknown-unknown
```

Gates PROMETHEUS:

```bash
npm run verify:prometheus
npm run verify:prometheus-api
cargo test --manifest-path prometheus/Cargo.toml --locked --workspace --all-targets
cargo clippy --manifest-path prometheus/Cargo.toml --locked --workspace --all-targets -- -D warnings
```

Auditorias com GPU física, regeneração deliberada do GIF e demais comandos estão
no [guia de validação](quality/VALIDATION.md). O histórico Git verificável
começa em **2026-07-20**.

## Leituras

- [The Rust Programming Language](https://doc.rust-lang.org/book/)
- Kandel et al., [*Principles of Neural Science*](https://books.google.com/books/about/Principles_of_Neural_Science_Sixth_Editi.html?id=8yGq0QEACAAJ)
- [Allen Institute · Education Resources](https://alleninstitute.org/education/resources)
- [Referências científicas do projeto](references/REFERENCES.md)
