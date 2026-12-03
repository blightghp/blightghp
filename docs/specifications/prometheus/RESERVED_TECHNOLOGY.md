# Tecnologia reservada

> *Based on an in-development technology. All rights reserved.*

**Estado:** normativo desde 3 de dezembro de 2026 · decisões de origem:
[PADR-003](DECISIONS.md#padr-003--portas-e-implementações-de-referência) e
[PADR-006](DECISIONS.md#padr-006--licença-reservada)

Partes do PROMETHEUS se baseiam em uma tecnologia em desenvolvimento cujos
direitos são integralmente reservados ao autor. Este documento diz o que pode
aparecer neste repositório público e o que nunca aparece.

## 1 · Classes de material

| Classe | O que é | Neste repositório |
| :-- | :-- | :-- |
| `P` · público | artigos, padrões, documentação oficial, técnicas amplamente conhecidas | sim, com citação |
| `I` · interface | *trait*, formato, unidades, invariantes, orçamento, fixture sintética e a implementação de referência simples que satisfaz a interface | sim, sob a [licença do PROMETHEUS](../../../prometheus/LICENSE) |
| `R` · reservado | nomes internos, matemática, algoritmos, shaders, parâmetros, medições, corpus, caminhos e qualquer coisa potencialmente patenteável | **nunca** — nem renomeado, nem resumido, nem comentado |

Na dúvida, o material é `R`. Renomear não protege: um algoritmo publicado com
outro nome continua publicado.

## 2 · Como uma capacidade reservada chega ao motor

| Etapa | Entrega pública | Recusa se |
| :-- | :-- | :-- |
| R-1 · necessidade | problema observado numa cena PROMETHEUS, com fase do roadmap | a motivação não é uma lacuna observada |
| R-2 · interface | *trait* com nome genérico e descritivo, unidades, orçamento e fixture sintética | a interface revela a técnica por nome, tipo, parâmetro ou comentário |
| R-3 · referência | implementação simples e pública que faz o produto funcionar sozinha | o produto público depende da peça reservada |
| R-4 · paridade | a implementação reservada, fora deste repositório, reproduz a referência na fixture pública | a prova pública depende de medição reservada |
| R-5 · rollback | a referência continua compilando e testada em todo build | não há caminho de volta |

Implementações reservadas não são publicadas, vendorizadas, ligadas por
dependência `git` ou `path` externa, nem distribuídas como binário neste
repositório. Desempenho citado aqui é sempre medido aqui, com ambiente e método.

## 3 · Proibições mecânicas

| Regra | Imposição |
| :-- | :-- |
| sem dependência `git` | PX-L05 em `scripts/verify/verify_prometheus_layers.js` |
| sem `path` para fora do repositório | PX-L05 |
| sem termo reservado em arquivo versionado | `npm run verify:reserved`, com a lista de termos mantida fora do repositório |
| sem binário, DLL, cabeçalho ou SDK restrito | revisão de PR e `.gitignore`; nunca versionado |

`verify:reserved` lê a lista de termos do arquivo apontado por
`PROMETHEUS_RESERVED_TERMS` ou de `~/.config/prometheus/reserved-terms.txt`.
Varre arquivos versionados, seus caminhos e o texto legível de binários; com
`--range`, também cada commit do intervalo — mensagem, caminhos e todo conteúdo
adicionado, mesmo que um commit posterior o remova. Sem lista, o comando avisa e
não falha, para que o CI público nunca precise conhecer os termos; antes de
publicar, `--require-list` faz a ausência da lista reprovar. Variável apontando
para arquivo inexistente sempre reprova.

## 4 · Ferramental genérico

Digest enquadrado, RNG por contador, contadores de alocação, relatórios
estatísticos e verificadores de camada são técnicas públicas (`P`) e podem ser
escritos aqui livremente.
