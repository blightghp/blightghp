# Arquitetura do PROMETHEUS

**Revisão:** 4 · 16 de dezembro de 2026 · diretriz industrial de meshes, camadas e películas
**Estado:** normativa. Substitui as descrições anteriores do renderizador nativo.
**Decisões:** [registro de decisões](DECISIONS.md) · **Tecnologia reservada:**
[política](RESERVED_TECHNOLOGY.md) · **Roteiro:** [roadmap canônico](../../planning/ROADMAP.md)

> *Based on an in-development technology. All rights reserved.* — [licença](../../../prometheus/LICENSE)

PROMETHEUS é um renderizador nativo pequeno, leve e econômico, em Rust e `wgpu`,
que apresenta estados publicados por uma simulação determinística. O primeiro consumidor é o BRAIN
PRO. O motor não contém ciência, não decide ciência e não transforma realismo
visual em evidência.

## 1 · O que mudou no reinício

| Antes (agosto de 2026) | Agora (PX-0…PX-6) |
| :-- | :-- |
| três documentos de arquitetura contraditórios | uma arquitetura, um roadmap, um registro de decisões |
| `engine/` com oito crates em diretório plano | `prometheus/crates/<camada>/<crate>`: a posição física declara a camada |
| camadas descritas em prosa, `window` (L1) dependendo de `gpu` (L2) | camadas verificadas por `npm run verify:prometheus` (PX-L01…L08) |
| `pub struct Vec2(pub glam::Vec2)`: o tipo de terceiro era a API da fachada | inventário da API pública versionado e verificado por `npm run verify:prometheus-api` (API-1…API-3, §3.2) |
| `RenderExtractable` sem consumidor | contrato `prometheus-bridge` com porta somente leitura e admissão fail-closed |
| fases nomeadas pelo efeito prometido | fases definidas por prova observável |
| vocabulário do produto dentro do motor (título “BRAIN PRO” na janela) | motor agnóstico; produto vive em `apps/` |

## 2 · Princípios normativos

| ID | Requisito |
| :-- | :-- |
| PX-001 | **Isolamento científico.** Nenhum crate do motor escreve na fonte de simulação. Estado entra apenas por [`ExtractionPort`](#5--contrato-de-ponte) (`&self`). Herda GFX-001. |
| PX-002 | **Proveniência obrigatória.** Todo objeto apresentado declara `STATE`, `TOPOLOGY` ou `DECORATION`; só `STATE` carrega valor publicado. Herda GFX-002. |
| PX-003 | **Camada é posição.** Um crate em `crates/<camada>/` depende apenas de camadas menores ou da mesma camada. Ciclos são impossíveis pelo Cargo; subidas são recusadas pelo verificador. |
| PX-004 | **Motor agnóstico.** Crates de motor não contêm vocabulário de produto ou anatomia (PX-L08). Produto vive em `apps/` e, a partir de PX-3, na camada `product` criada por decisão própria. |
| PX-005 | **Uma fachada.** Consumidores externos importam `prometheus-core`. Nenhum tipo emprestado atravessa a fachada sem decisão registrada: `glam` não atravessa de forma alguma, e os empréstimos que restam estão listados na [política de dependências](DEPENDENCY_POLICY.md#21--empréstimos-registrados-na-fachada) e verificados por máquina (§3.2). |
| PX-006 | **Sem `unsafe`.** O workspace proíbe `unsafe`; uma exceção exigiria decisão, comentário `SAFETY`, Miri quando aplicável e inventário versionado. |
| PX-007 | **Determinismo nomeado.** Cada laço declara seu domínio de determinismo (§7) e a prova que o sustenta. |
| PX-008 | **GPU não é autoridade.** Resultado de shader nunca retorna para a simulação. |
| PX-009 | **Orçamento junto do efeito.** Todo passe entra com teto de draws, triângulos, bytes e milissegundos, medido no mesmo corte. Herda PERF-011. |
| PX-010 | **Tecnologia reservada fica fora.** Este repositório publica interfaces e implementações de referência; material reservado nunca é publicado ([política](RESERVED_TECHNOLOGY.md)). Dependência `git` ou `path` para fora do repositório é recusada (PX-L05). |
| PX-011 | **Local-first.** Sem rede, telemetria ou serviço remoto implícitos. Herda ARC-007. |
| PX-012 | **Sem alegação clínica.** Nenhum artefato é dispositivo médico, treinamento validado ou reprodução de paciente. Herda AST-001. |
| PX-013 | **Autoria por meshes, camadas e películas.** O desenho gráfico realista nasce de meshes admitidos por manifesto, organizados em pilha de camadas visuais e vestidos por películas declarativas ([PADR-007](DECISIONS.md#padr-007--autoria-gráfica-por-meshes-camadas-e-películas)); o motor nunca esculpe anatomia em código (geometria sintética serve apenas a calibração e fallback). Herda GFX-091…093. |

## 3 · Camadas

```text
prometheus/
├── Cargo.toml                 workspace próprio · lints próprios · lock próprio
├── rust-toolchain.toml        Rust 1.97.1 fixado
├── shaders/                   WGSL do motor (sem vocabulário de produto)
├── crates/
│   ├── foundation/    L0      prometheus-error · prometheus-math · prometheus-alloc
│   ├── substrate/     L1      prometheus-ecs · prometheus-bridge
│   ├── gpu/           L2      prometheus-render-graph · prometheus-gpu
│   ├── presentation/  L3      prometheus-window  (contratos agnósticos de mesh, camada visual, película e passes a partir de PX-2)
│   └── facade/        L4      prometheus-core
└── apps/              L5      binários; únicos autorizados a ligar `brain-engine` (a partir de PX-1)
```

| Camada | Pergunta que responde | Pode depender de |
| :-- | :-- | :-- |
| L0 `foundation` | como falhar, medir espaço e alocar sem surpresa | crates externos auditados |
| L1 `substrate` | como os dados existem e como a ciência chega ao motor | L0 |
| L2 `gpu` | como um quadro é planejado e executado na GPU | L0–L1 |
| L3 `presentation` | como o quadro chega a uma janela e a uma pessoa | L0–L2 |
| L4 `facade` | qual é a única API pública versionada | L0–L3 |
| L5 `apps` | qual produto, ciência e host compõem um executável | tudo, inclusive `brain-engine` |

### 3.1 · Regras mecânicas (`scripts/verify/verify_prometheus_layers.js`)

| Regra | Recusa |
| :-- | :-- |
| PX-L01 | membro fora de `crates/<camada>/<crate>` ou `apps/<crate>` |
| PX-L02 | diretório com nome diferente do pacote |
| PX-L03 | dependência (normal, dev ou build) para camada maior |
| PX-L04 | `brain-engine` fora de `apps/` |
| PX-L05 | dependência `git` ou `path` que sai do repositório — em membros, `[workspace.dependencies]`, `[patch]`, `[replace]` ou `.cargo/config` |
| PX-L06 | crate sem `[lints] workspace = true`; a lista de dívida (`LINT_DEBT`) está vazia desde PX-0.2 e crate novo nunca entra nela |
| PX-L07 | crate que não proíbe `unsafe` |
| PX-L08 | vocabulário de produto/anatomia em crate de motor ou shader |

O verificador roda em `npm run check` e no job PROMETHEUS do CI, nas duas
plataformas. Seu próprio teste (`scripts/verify/verify_prometheus_layers.test.js`)
prova cada recusa com um workspace sintético.

### 3.2 · Superfície pública (`scripts/verify/verify_prometheus_api.js`)

| Regra | Recusa |
| :-- | :-- |
| API-1 | módulo, constante, alias, struct (campos públicos e `#[repr]`), enum, trait, função, método ou impl da fachada que difira de `prometheus/fixtures/public-api-v1.json`; a fixture só muda por `node scripts/verify/verify_prometheus_api.js --write`, em commit revisado |
| API-2 | tipo de terceiro na superfície pública: `glam` sempre; `wgpu`, `winit`, `bytemuck`, `blake3` e qualquer outro fora dos módulos da [tabela de empréstimos registrados](DEPENDENCY_POLICY.md#21--empréstimos-registrados-na-fachada) |
| API-3 | empréstimo registrado que deixou de aparecer: a lista só encolhe |

O verificador lê o código-fonte com um tokenizador e um analisador de itens
próprios (Node puro, sem dependência e sem compilador), porque
`rustdoc --output-format json` exige `-Z unstable-options` no toolchain estável
fixado e o programa veta nightly e `RUSTC_BOOTSTRAP`. Itens sob `#[cfg(test)]` e
sob *feature* desligada ficam fora do inventário; uma *feature* que algum membro
habilite entra nele, de modo que ligar `legacy-glam-deref` na fachada reprova por
`glam`. O que o analisador não interpreta (macro em posição de item, `#[path]`,
`cfg_attr`, predicado `cfg` além de `test` e `feature`, `union`, bloco `extern`,
reexportação com renomeação) reprova em vez de ser ignorado: a análise é
sintática, não semântica. Roda em `npm run check` e no job PROMETHEUS do CI;
`scripts/verify/verify_prometheus_api.test.js` prova cada recusa com workspaces
sintéticos.

## 4 · Fluxo de dados

```mermaid
flowchart LR
    subgraph SCI["ciência · workspace raiz (intocado)"]
      BE["brain-engine<br/>passo fixo · cinco hashes"]
    end
    subgraph APP["prometheus/apps (PX-1+)"]
      AD["adaptador<br/>impl ExtractionPort"]
    end
    subgraph ENG["prometheus/crates"]
      BR["L1 bridge<br/>FrameSequencer"]
      RG["L2 render-graph<br/>plano determinístico"]
      GPU["L2 gpu<br/>executor wgpu 30"]
      WIN["L3 presentation<br/>janela · quadro"]
    end
    BE -- "&self · snapshot" --> AD --> BR --> RG --> GPU --> WIN
    WIN -. "nunca retorna" .-x BE
```

A apresentação interpola; a simulação avança em passo fixo. Um quadro perdido
nunca altera o número de passos executados. Tempo de parede decide apenas quantos
passos pedir.

## 5 · Contrato de ponte

`prometheus-bridge` (L1, sem dependências) é a única fronteira entre fonte e
motor. Ele é agnóstico: os nomes dos domínios de digest pertencem ao adaptador.

| ID | Invariante | Imposição |
| :-- | :-- | :-- |
| BR-001 | a apresentação nunca escreve na fonte | `ExtractionPort::extract(&self)` |
| BR-002 | nenhum quadro sem digest de integridade | `FrameHeader::new` recusa conjunto vazio |
| BR-003 | o tempo lógico só avança | `FrameSequencer::admit` exige tick estritamente crescente e tempo não decrescente |
| BR-004 | os domínios de digest são estáveis na sessão | rótulos e ordem comparados quadro a quadro |
| BR-005 | rejeição atômica | admissão recusada não altera o estado admitido; contador de recusas sobe |
| BR-006 | proveniência tipada | `Provenance::{State, Topology, Decoration}`; só `State` carrega valor publicado |

Rótulos seguem a gramática `[a-z][a-z0-9_]*` (até 32 bytes), validada em tempo
de compilação quando usada em contexto `const`. O *fingerprint* do cabeçalho é
FNV-1a 64 sobre enquadramento canônico com prefixo de comprimento: serve para
regressão, nunca como digest de segurança.

O adaptador de PX-1 publicará os cinco domínios do BRAIN PRO
(`state`, `corticothalamic`, `cell_patch`, `chemical`, `cell_spike_events`). O
`RenderExtractable` existente em `brain-engine` permanece como está; sua
substituição ou remoção é decisão do workspace científico, não do motor.

## 6 · Portas e implementações de referência

O código deste repositório é legível por qualquer pessoa; parte do que o motor
pode vir a usar não é. A arquitetura separa as duas coisas por **portas**
([PADR-003](DECISIONS.md)):

1. cada capacidade avançada nasce como *trait* pública em PROMETHEUS, com
   contrato, unidades, orçamento e fixture pública;
2. a primeira implementação é **de referência**: simples, auditável, pública e
   suficiente para o produto funcionar;
3. uma implementação reservada, mantida fora deste repositório, só substitui a
   referência num build próprio e depois de provar paridade sobre a mesma
   fixture pública;
4. a referência nunca é apagada: ela é o oráculo e o rollback.

Assim, o produto público nunca depende de código que não é publicado, e
nenhuma prova pública depende de medição reservada.

## 7 · Determinismo

| Domínio | Garantia | Prova |
| :-- | :-- | :-- |
| científico | bit a bit no runtime, plataforma e fixture promovidos | replay + cinco hashes + ambiente registrado (`brain-engine`) |
| de ponte | sequência admitida idêntica para a mesma fonte e o mesmo roteiro | fingerprints por quadro comparados entre execuções (PX-1) |
| de apresentação | reprodutível por construção, não bit a bit no pixel | hash de geometria/atributos assados + comparação perceptual com envelope por backend |

Reduções paralelas usam partição fixa e fusão por ID crescente; nenhuma operação
usa `fast-math` implícito; target, `target-cpu`, SIMD, FMA e flags fazem parte do
envelope.

## 8 · Pipeline de quadro alvo

```mermaid
flowchart LR
    S["snapshot admitido"] --> C["culling · camadas e LODs"] --> D["depth prepass · meshes"] --> M["matéria + películas"]
    M --> L["luz direta + ambiente"] --> T["películas de tecido: umidade · translucidez"]
    T --> X["corte com proxies estanques · descascar camadas"] --> P["composição"] --> K["tone mapping"] --> U["selo · rótulos"]
```

PX-2 entrega `depth prepass → matéria/película → luz → composição → tone mapping`
sobre contratos agnósticos de mesh, camada e película alimentados por fixture
sintética mínima. Cada caixa é um passe declarado em `prometheus-render-graph`,
com teto e fallback.

### 8.1 · Substrato industrial: meshes, camadas e películas

Para atingir realismo sem inflar o motor com geometria desenhada em código e sem
violar `PX-004`/`PX-L08`:

1. **Meshes e proxies (`MeshAsset`):** o motor carrega buffers indexados
   imutáveis (posições, normais, tangentes, UVs, atributos assados de
   oclusão/curvatura/espessura, grupos de sub-segmento para picking e família de
   LODs) validados antes de qualquer reserva em GPU, além de *proxies estanques*
   de baixa densidade exclusivos para tampas de corte geométrico.
2. **Pilha de camadas (`LayerStack`):** cada entidade visual pertence a uma
   camada espacial explícita com ordem, visibilidade, opacidade de descascamento,
   participação em corte, máscara de picking, orçamento e `Provenance`.
3. **Películas (`MaterialFilm`):** perfis ópticos declarativos vestem meshes de
   matéria (base difusa, microrrelevo *tileable*, verniz especular de umidade,
   translucidez subsuperficial e película triplanar de seção), com reversão
   atômica para perfil esquemático e zero retorno para a simulação.

## 9 · Disciplina de evidência

Práticas de evidência que valem para todo corte:

| Prática | Regra em PROMETHEUS |
| :-- | :-- |
| estados de gate | `A EXECUTAR`, `PASSOU`, `FALHOU`, `BLOQUEADO`; sempre com objeto, ambiente e evidência; um teste verde numa folha não promove o crate |
| tríade de recurso GPU | barreira ordena, fence certifica conclusão, oráculo CPU valida dados; nenhuma substitui outra |
| ledger zerado | contadores próprios em zero não provam ausência de memória opaca do driver; indisponível permanece indisponível |
| recusa antes do recurso | admissão recusa entrada inválida antes de reservar slot ou memória |
| medição pré-registrada | protocolo, corpus, aquecimento e estimadores fixados antes de medir; quadros correlacionados usam reamostragem por blocos |
| tolerância honesta | nenhum epsilon escolhido para esconder divergência; resultado desfavorável permanece falha |

## 10 · O que esta arquitetura não resolve

- **Tempo:** um mantenedor; cada fase precisa entregar valor observável.
- **Modelagem autoral de assets:** o motor consome meshes, proxies e películas
  validados por manifesto ([PADR-007](DECISIONS.md#padr-007--autoria-gráfica-por-meshes-camadas-e-películas))
  e recusa substituir modelagem anatômica por geometria desenhada em código; a
  curadoria e o licenciamento dos ativos seguem os contratos de
  [GRAPHICS_SPEC](../GRAPHICS_SPEC.md#paradigma-industrial-para-realismo-meshes-camadas-e-películas)
  e o anexo técnico do [plano 0.10](../../planning/web/PLAN_0.10_ASSET_REALISM.md).
- **Validação clínica:** fora de escopo, permanentemente.
- **Paridade com motores comerciais:** não é objetivo nem promessa.

Documentos irmãos: [visão geral](README.md) · [decisões](DECISIONS.md) ·
[tecnologia reservada](RESERVED_TECHNOLOGY.md) · [dependências](DEPENDENCY_POLICY.md) ·
[léxico](GLOSSARY.md) · [plano de execução](../../planning/PLAN_PROMETHEUS.md).
