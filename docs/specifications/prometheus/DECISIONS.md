# Registro de decisões do PROMETHEUS

**Formato:** contexto → decisão → consequências → reversão. Uma decisão só muda
por nova entrada que a substitua; entradas antigas não são editadas além de
correção de link.

| ID | Decisão | Estado | Data |
| :-- | :-- | :-- | :-- |
| [PADR-001](#padr-001--reinício-e-workspace-em-camadas) | reinício do programa e workspace `prometheus/` em camadas físicas | aceita | 2026-12-03 |
| [PADR-002](#padr-002--contrato-de-ponte-agnóstico) | contrato de ponte agnóstico, somente leitura e fail-closed | aceita | 2026-12-03 |
| [PADR-003](#padr-003--portas-e-implementações-de-referência) | tecnologia reservada fica fora; o repositório publica porta e implementação de referência | aceita | 2026-12-03 |
| [PADR-004](#padr-004--trilha-web-em-manutenção) | BRAIN PRO Web passa a trilha de manutenção | aceita | 2026-12-03 |
| [PADR-005](#padr-005--ciência-só-em-apps) | somente `apps/` liga `brain-engine`; decisão de host adiada para PX-6 | aceita | 2026-12-03 |
| [PADR-006](#padr-006--licença-reservada) | licença reservada para todo o workspace `prometheus/` | aceita | 2026-12-03 |

## PADR-001 · Reinício e workspace em camadas

**Contexto.** Em setembro de 2026 coexistiam três descrições incompatíveis do
renderizador nativo e um workspace `engine/` real com oito crates descritos como
L0–L4. A camada de janela dependia da camada de GPU, contrariando a própria
descrição. Quatro crates não herdavam os lints do workspace.

**Decisão.** Reiniciar o programa como PROMETHEUS, com uma única arquitetura e
um único roadmap. O workspace passa a `prometheus/`, e cada crate vive em
`crates/<camada>/<crate>`. O verificador `verify_prometheus_layers.js` torna as
regras PX-L01…L08 executáveis.

**Consequências.** Caminhos de CI, Dependabot, CODEOWNERS e auditoria de
dependências mudam de `engine/` para `prometheus/`. Nenhuma API pública muda; o
lockfile recebe apenas o novo pacote local. A documentação anterior foi
retirada da árvore.

**Reversão.** Mover diretórios de volta e restaurar os caminhos; não há migração
de dados.

## PADR-002 · Contrato de ponte agnóstico

**Contexto.** `RenderExtractable`, em `brain-engine`, define fatias somente
leitura, mas não tinha consumidor, não carregava esquema nem ordem e expressava
integridade por um único `u64`, enquanto a ciência publica cinco domínios.

**Decisão.** Criar `prometheus-bridge` (L1, zero dependências) com
`ExtractionPort` (`&self`), `FrameHeader` (esquema, tick, tempo e até oito
digests rotulados) e `FrameSequencer`, que recusa atomicamente esquema
divergente, tick que não avança, tempo regressivo e mudança de domínios.

**Consequências.** O motor não conhece os nomes dos domínios do BRAIN PRO; o
adaptador de PX-1 os declara. `RenderExtractable` continua intocado.

**Reversão.** Remover o crate e a reexportação da fachada.

## PADR-003 · Portas e implementações de referência

**Contexto.** Parte do que o motor pode vir a usar é tecnologia em
desenvolvimento com todos os direitos reservados. Este repositório é público e
roda CI hospedado: ele não pode depender de código que não publica, e uma prova
pública não pode depender de medição reservada.

**Decisão.** Toda capacidade nasce como porta pública com uma implementação de
referência pública e simples. Uma implementação reservada vive fora deste
repositório e só substitui a referência num build próprio, provando paridade
sobre fixture pública ([política](RESERVED_TECHNOLOGY.md)). A referência
permanece como oráculo e rollback.

**Consequências.** Desempenho de ponta pode chegar depois da funcionalidade.
Dependência `git` ou `path` externa é recusada mecanicamente (PX-L05).

**Reversão.** Nenhuma prevista; publicar material reservado exigiria decisão
explícita do titular.

## PADR-004 · Trilha Web em manutenção

**Contexto.** WIP global 1 e um único mantenedor. A trilha Web tinha R10-E e
R10-F com evidência parcial e promoção pendente, enquanto o motor nativo estava
sem rumo verificável.

**Decisão.** PROMETHEUS passa a ser a trilha ativa. BRAIN PRO Web `0.9.x`
continua publicado e recebe apenas segurança, dependências, correções e as
automações de perfil. R10-P, R10-G, R10-H e R11 ficam suspensos no backlog com
seu estado preservado.

**Consequências.** O GIF publicado continua documentando o Web/Fallback e nunca
o renderizador nativo. Retomar a trilha Web exige revisão do roadmap.

**Reversão.** Nova revisão do roadmap.

## PADR-005 · Ciência só em `apps`

**Contexto.** A contradição C-09 (host Tauri que só publica schema) só fecha
quando um executável nativo roda a simulação e prova os cinco hashes.

**Decisão.** Apenas crates em `prometheus/apps/` podem depender de
`brain-engine` (PX-L04). O primeiro, em PX-1, é um runner sem janela e sem GPU.
A escolha entre Tauri e executável próprio fica para PX-6, com medição.

**Consequências.** Os crates de motor permanecem testáveis sem a ciência.

**Reversão.** Nova decisão que crie uma camada intermediária de produto.

## PADR-006 · Licença reservada

**Contexto.** O workspace era declarado MIT, com um crate Apache-2.0. Parte do
programa se baseia em tecnologia em desenvolvimento, e o titular quer publicar o
código para leitura sem conceder uso, cópia, redistribuição ou licença de
patente.

**Decisão.** Todo o workspace `prometheus/`, inclusive
`prometheus-render-graph`, passa à [licença reservada](../../../prometheus/LICENSE)
(`LicenseRef-PROMETHEUS-Reserved`), com o aviso *Based on an in-development
technology. All rights reserved.* Os crates são `publish = false`. O resto do
repositório não muda de licença.

**Consequências.** Leitura e avaliação pessoal continuam permitidas; qualquer
outro uso exige autorização escrita. Dependências de terceiros mantêm suas
próprias licenças (DEPP-008). A mudança vale a partir desta versão: cópias
recebidas antes sob outra licença não são afetadas por ela.

**Reversão.** Nova decisão do titular com outra licença.
