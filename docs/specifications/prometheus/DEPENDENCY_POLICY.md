# Política de dependências e supply chain · PROMETHEUS

**Estado:** normativa desde 21 de agosto de 2026; revista no reinício de 3 de
dezembro de 2026 e em PX-0.3 (17 de dezembro de 2026, DEPP-001 e §2.1). Vale
para `prometheus/Cargo.toml` e `prometheus/Cargo.lock`.
**Pré-requisito de leitura:** [arquitetura](ARCHITECTURE.md)

PROMETHEUS começa com poucos empréstimos declarados, isola-os por fachada
quando cruzam a API pública e só os devolve em cortes medidos. Este documento
existe para que ninguém — inclusive o autor daqui a dois anos — confunda
“usamos por enquanto” com “é nosso”.

## 1 · Política

| ID | Regra |
| :-- | :-- |
| DEPP-001 | Tipo externo não atravessa a API pública de `prometheus-core` sem decisão registrada. Desde PX-0.3, `npm run verify:prometheus-api` extrai o inventário da API pública do código-fonte, compara-o com `prometheus/fixtures/public-api-v1.json` e reprova qualquer tipo de terceiro fora da tabela da §2.1; `glam` é proibido sem exceção. |
| DEPP-002 | Toda dependência tem pacote exato, versão no lock, SPDX, escopo (`runtime`, `build` ou `dev`), features mínimas e uma frase dizendo **o que aconteceria se ela desaparecesse amanhã**. |
| DEPP-003 | Toda dependência tem gate de aposentadoria nomeado no [roadmap](../../planning/ROADMAP.md) ou é declarada **permanente** com justificativa. |
| DEPP-004 | Vendorização não ocorre por conveniência; `cargo vendor` controlado só para build offline/reproduzível, preservando origem, licença, hash e atualização rastreável. |
| DEPP-005 | Substituir um empréstimo exige paridade medida — funcional, visual e de custo — antes de remover o caminho antigo. Rollback por feature permanece por um ciclo. |
| DEPP-006 | Dependência nova exige revisão no corte que precisa dela, com ameaça, alternativas, features mínimas e rollback; adição “de passagem” é proibida. |
| DEPP-007 | O workspace mantém `Cargo.lock` e roda `cargo audit` no CI; advisory aceito exige responsável, prazo e mitigação. |
| DEPP-008 | Licença de dependência precisa permitir uso sob a [licença reservada](../../../prometheus/LICENSE) do workspace (MIT, Apache-2.0, BSD, Zlib ou equivalente); *copyleft* forte é recusado. |
| DEPP-009 | Nenhuma dependência aponta para `git` ou `path` fora do repositório (PX-L05). Componentes reservados nunca entram como dependência ([política](RESERVED_TECHNOLOGY.md)). |

## 2 · Empréstimos atuais

| Capacidade | Pacotes | Fachada | Situação |
| :-- | :-- | :-- | :-- |
| API gráfica portátil | `wgpu`, `naga` | `prometheus-gpu` | ativo; atualização é corte próprio |
| janela e entrada | `winit` | `prometheus-window` | ativo |
| bloqueio assíncrono mínimo | `pollster` | interno | permanente provável |
| álgebra e layout | `glam`, `bytemuck`, `half`, `libm` | `prometheus-math` | ativo; tipos de `glam` removidos da fachada em PX-0.3 (campo privado, API própria; inventário verificado por `verify:prometheus-api`); rollback pela feature `legacy-glam-deref` por um ciclo |
| concorrência | `crossbeam-*` | interno | ativo |
| serialização e diagnóstico | `serde`, `serde_json`, `thiserror`, `tracing` | interno | ativo |
| digest de conteúdo | `blake3` | interno | permanente; segurança não é reinventada |
| bancada | `criterion` | só `dev` | ativo |

### 2.1 · Empréstimos registrados na fachada

A tabela abaixo é o espelho de `REGISTERED_FACADE_BORROWS` em
`scripts/verify/verify_prometheus_api.js`; um teste do verificador exige que as
duas coincidam. É a lista **completa** de tipos de terceiros que a API pública de
`prometheus-core` ainda mostra, módulo a módulo. `glam` nunca é registrável. Um
empréstimo fora da tabela, em módulo não listado, ou de crate desconhecido,
reprova; uma linha cujo empréstimo deixou de aparecer também reprova, para que
a lista só encolha. A fase de revisão decide se o tipo é escondido atrás de um
tipo próprio ou se a linha é renovada com nova justificativa.

| Pacote | Módulo da fachada | Onde aparece | Revisão |
| :-- | :-- | :-- | :-- |
| `wgpu` | `gpu` | `RenderContext`, `ResourceFactory`, `ImportedTexture` e o executor do grafo nomeiam tipos do backend gráfico | PX-2 |
| `wgpu` | `window` | `AppWindow` expõe a superfície e a configuração do backend gráfico | PX-2 |
| `winit` | `window` | `AppWindow` expõe o tipo de janela do sistema de janelas | PX-2 |
| `bytemuck` | `math` | os tipos de álgebra derivam `Pod` e `Zeroable` para o upload sem cópia de buffers | PX-2 |
| `bytemuck` | `alloc` | `FrameArena::alloc_slice` limita `T` a `Pod` | PX-2 |
| `bytemuck` | `ecs` | o trait `Component` herda `Pod` como supertrait | PX-2 |
| `blake3` | `testkit` | `DeterminismHarness` devolve e compara `blake3::Hash` | PX-2 |

## 3 · Áreas com presunção de autoria

| Área | Crate | Motivo |
| :-- | :-- | :-- |
| álgebra e geometria do motor | `prometheus-math` | identidade numérica do motor |
| *fingerprint* de regressão | `prometheus-bridge` | o formato é contrato do programa; digest de segurança usa implementação auditada |
| grafo de quadro | `prometheus-render-graph` | espinha do orçamento gráfico |
| renderer de alto nível | camada `presentation` | é o produto |

Codecs, *shaping* Unicode, compressão, criptografia e assinaturas seguem a regra
oposta: implementação madura e auditada é o padrão.

## 4 · Forma de uma fachada

1. a fachada define **o vocabulário que queremos**, não o do empréstimo;
2. a fachada é escrita antes do backend, e o backend se adapta a ela;
3. se a fachada estiver difícil de escrever sem espelhar o empréstimo, o corte
   está mal desenhado e deve parar;
4. a fachada carrega o teste de conformidade que um backend próprio precisará
   passar mais tarde.

## 5 · Critério de aposentadoria

Um empréstimo só é devolvido quando **todas** as condições valem:

| # | Condição |
| :-- | :-- |
| 1 | o backend próprio passa a mesma suíte de conformidade da fachada |
| 2 | a imagem de referência bate dentro do envelope declarado por backend |
| 3 | o custo medido (quadro p50/p95, memória, inicialização) não regride além da tolerância versionada |
| 4 | existe fallback por feature para o caminho emprestado durante um ciclo inteiro |
| 5 | a auditoria do corte registra ambiente, comandos e números reais |

A camada gráfica é a última a ser devolvida, porque é a única cuja substituição
malfeita destrói o produto.
