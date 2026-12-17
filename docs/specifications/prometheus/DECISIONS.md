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
| [PADR-007](#padr-007--autoria-gráfica-por-meshes-camadas-e-películas) | desenho gráfico realista por meshes, camadas e películas, nunca esculpido em código | aceita | 2026-12-16 |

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
lockfile recebe apenas o novo pacote local.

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

## PADR-007 · Autoria gráfica por meshes, camadas e películas

**Contexto.** Na trilha Web (`R10-D`/`R10-E`), construir anatomia realista "em
código" — icosferas deformadas por ruído procedural, tubos gerados em runtime e
primitivas geométricas — atingiu seu teto estrutural: sulcos procedurais não
correspondem a marcos anatômicos reais, vasos atravessam envelopes e formas
celulares permanecem esquemáticas. Na revisão 3 do roadmap nativo, `PX-3` ainda
previa portar essa superfície procedural em código para Rust como alvo do Atlas.

**Decisão.** Para o desenvolvimento realista, o desenho gráfico do programa
abandona a modelagem anatômica em código e adota a tríade industrial declarativa
**meshes + camadas + películas**:

1. **Meshes (malhas e proxies):** a forma espacial entra como ativo geométrico
   preparado fora do laço e admitido por manifesto validado (formato binário ou
   glTF/GLB determinístico, licença compatível, SHA-256, unidades, orientação,
   UVs reais, normais/tangentes, atributos assados de oclusão/curvatura/espessura,
   família de LODs, agrupamento de ramos por classe com índice de segmento para
   picking sem explosão de draws e *proxies estanques* dedicados para tampas de
   corte geométrico). Geometria gerada em código fica restrita a primitivas
   canônicas sintéticas de calibração/teste (`PX-2`) e fallback atômico de
   segurança (`PADR-003`).
2. **Camadas (pilha visual — *layer stack*):** a cena organiza seus meshes em
   estratos espaciais e anatômicos explícitos, ordenados, isoláveis, recortáveis
   e descascáveis (coberturas, parênquima cortical/subcortical, substância
   branca, árvores vasculares, microdomínios celulares/sinápticos, planos de
   corte com tampa e overlays/selos), cada qual com visibilidade, opacidade,
   participação em corte, máscara de picking, orçamento e classe de proveniência
   (`STATE`, `TOPOLOGY` ou `DECORATION`).
3. **Películas (*material films*):** o acabamento realista (base física de
   matéria, microrrelevo *tileable*, oclusão assada, película especular de
   umidade/serosidade, translucidez subsuperficial e resposta triplanar de face
   de seção) é aplicado como película declarativa e substituível sobre meshes
   elegíveis do passe de matéria, desacoplada da topologia geométrica, com
   reversão atômica ao perfil esquemático e sem tocar no estado científico.

**Consequências.** `PX-2` introduz em `L3 presentation` os contratos agnósticos
de `Mesh`, `Layer` e `MaterialFilm` provados sobre fixture sintética mínima;
`PX-3` deixa de portar gerador procedural de anatomia em código e passa a
entregar a ingestão estrita de meshes/proxies, vínculo fechado ao catálogo e
pilha de camadas com corte geométrico; `PX-4` entrega o compositor de películas
realistas e perfis de orçamento. Os crates de motor continuam agnósticos de
vocabulário anatômico (`PX-004`/`PX-L08`); ativos e catálogos anatômicos vivem
na fronteira de produto/`apps/`.

**Reversão.** Nova decisão registrada caso restrições de distribuição ou
licenciamento de ativos obriguem um corte público a operar temporariamente
apenas sobre fixtures sintéticas de malha com pacotes externos opcionais.
