# Diretivas da próxima etapa · R10-E luz e materialidade

**Estado:** em andamento — cortes 1–8 (tone mapping, ambiente/luz, material regional,
fallback, cor-base regional e GTAO contido); não promovido. A matriz física versionada,
a revisão visual, a decisão GTAO e o GIF/manifesto/README foram sincronizados; a
promoção ainda pende.

**Corte 1:** `?toneMapping=agx` é o candidato atual; `?toneMapping=aces` preserva a
reversão explícita e `neutral` fica disponível apenas para comparação A/B. Alto contraste,
perda de contexto e erro de shader efetivam ACES até a condição segura ser restaurada.

**Corte 2:** o ambiente agora é um equiretangular procedural convertido uma vez por PMREM,
sem asset externo; o rig `hemisphere` + key/fill/rim é de apresentação e não altera geometria,
estado científico ou passes de `baseline`.

**Corte 3:** `transmission` e a atenuação associada saem do perfil; as quatro shells
overview R10-D consomem `aoFactor`, `curvature` e `thickness` já assados por um contrato
`onBeforeCompile` limitado, com parâmetros de córtex/cerebelo/tronco. Atributo ausente,
malformado ou shader incompatível aciona reversão atômica para `schematic`; os demais
objetos, inclusive vasos, não recebem esse hook. A sincronização dinâmica não recompila
material por quadro.

**Corte 4:** as doze entradas de topologia vascular declaram a região de apresentação
`vascular`, que recebe apenas ajuste moderado de reflectância no mesmo material físico.
Ela não recebe o shader assado R10-D, não troca cor, topologia, clipping ou bindings; as
classes arterial/venosa/capilar continuam distinguíveis pelo contrato vascular existente.

**Corte 5:** a tampa de stencil já existente recebe o material procedimental `cut-face` em
`MeshBasicMaterial`, com padrão neutro em espaço-mundo e proveniência explicitamente não
anatômica. Continua uma tampa por plano, com o mesmo stencil, clipping, opacidade, bloom
excluído e orçamento de 9/18 draws; não há textura, geometria, passe, Worker ou estado novo.

**Corte 6:** a injeção da face de corte valida todas as âncoras antes de mutar o shader e
saneia cor, `NaN`, infinito e limites de opacidade/padrão. Uma falha de compilação WebGL
continua a reverter AgX/material para ACES/esquemático e agora também desliga clipping,
removendo a tampa que poderia repetir o programa falho.

**Corte 7:** as quatro shells overview recebem uma cor-base quente/neutra limitada por
região (córtex, cerebelo e tronco), aplicada somente ao material físico de apresentação.
O valor-fonte e a codificação dinâmica continuam preservados: a ligação científica dessas
shells segue transformando estado apenas em opacidade. Vasos, overlays, topologia,
geometria, draws e o diagrama das outras vistas não recebem essa mistura; a sincronização
não aloca nem recompila material por quadro.

**Corte 8:** GTAO entra como experimento de meia resolução somente em `cinema`, na Visão
Geral realista e entre o render-base e a composição de bloom. O G-buffer oculta emissão e
decoração transitoriamente; clipping, alto contraste, `baseline`, `enhanced` e qualquer
fallback WebGL removem o passe e seus alvos. A evidência física mede 24 amostras separadas
em `baseline`, `enhanced` e `cinema`, registra escala 0,5 e prova os rollbacks de corte e
contraste antes de manter o efeito. `enhanced` mediu 67 draws com GTAO contra o teto 64 e
foi rejeitado sem elevar o orçamento; desligado, volta a 56 draws.

**Branch prevista:** `blightghp/r10-e-light-materiality`

**WIP:** 1; nenhum corte do renderizador nativo abre em paralelo

**Baseline:** R10-D concluído, validado e [auditado](../../audits/0.10/AUDIT_0.10_R10_D.md)

## Resultado esperado

Converter a macroforma procedural atual de “gel azul iluminado” em uma
ilustração anatômica 3D mais convincente por luz, resposta de material e
hierarquia de planos — sem alegar atlas, sem alterar geometria científica e sem
acrescentar custo líquido ao perfil `baseline`.

R10-E não consegue transformar ruído procedural em sulcos anatômicos nem corrigir
vasos que atravessam o envelope. Ele deve revelar melhor a forma existente e
deixar essas limitações explícitas, não escondê-las com bloom ou saturação.

## Diagnóstico visual de entrada

A inspeção das capturas anterior, lateral e coronal de
`artifacts/procedural-surface/` confirma:

| Dimensão | Estado R10-D | Alvo de R10-E |
| :-- | :-- | :-- |
| silhueta | macroforma reconhecível, ainda bulbosa e de baixa frequência | preservar; luz não deve fingir detalhe geométrico ausente |
| relevo | cavidades rasas, leitura dependente do ciano | separar giros/sulcos com key/fill/rim e AO assada |
| material | plástico/gel uniforme, azul elétrico dominante | tecido ilustrativo quente/neutro, rugosidade e lobo úmido controlados |
| profundidade | fundo preto e emissão comprimem planos | grade tonal e contraste local sem esmagar pretos |
| cerebelo/tronco | volumes legíveis, folia e transições fracas | parâmetros regionais distintos; nenhuma folia inventada por shader |
| vasos | tubos grossos, saturados e por vezes desconectados do envelope | reduzir competição visual e integrar luz; topologia fica fora do corte |
| corte | volume exposto ainda não lê como face de seção | material de seção distinguível, sempre `DECORATION` |
| outras cinco vistas | funcionais, mas majoritariamente rudimentares | aplicar a mesma disciplina de luz/material sem homogeneizar escalas |

## Referências comparativas

As referências são consultadas, não copiadas nem distribuídas:

- [NLM Visible Human · color cryosections](https://www.nlm.nih.gov/research/visible/photos.html): cor e relação córtex/cerebelo/tronco em seção;
- [Human Connectome Project · organização neurobiológica](https://www.humanconnectome.org/study/hcp-young-adult/project-protocol/neurobiologically-grounded-connectome): proporção, variabilidade e densidade da folha cortical;
- [BrainFacts/Society for Neuroscience · 3D Brain](https://www.brainfacts.org/3D-Brain): hierarquia didática e separação de regiões em um viewer 3D revisado;
- [EBRAINS · Human Brain Atlas](https://ebrains.eu/data-tools-services/brain-atlases/human-brain): navegação multiescala e distinção entre template, atlas e visualização;
- [revisão R10-D](../../reviews/VISUAL_REVIEW_R10_D.md): comparação interna e limites já promovidos.

Cada captura final deve ficar lado a lado com R10-D e com pelo menos duas classes
externas: uma fotografia/seção e um render didático/atlas. A auditoria descreve
diferenças; não importa pixels ou geometria dessas fontes.

## Ordem de implementação

1. Congelar seed, câmeras, seis vistas e captura anterior antes de mudar shader.
2. Introduzir tone mapping AgX/Neutral atrás de feature reversível para ACES;
   recalibrar exposição sem alterar a codificação de estado.
3. Reequilibrar ambiente e key/fill/rim para criar sombra de contato, borda e
   separação de planos sem bloom global.
4. Remover `transmission` do `baseline`; compor material em camadas baratas:
   base difusa, wrap diffuse, Fresnel/lobo úmido, `thickness`, `aoFactor` e grade.
5. Criar parâmetros regionais para córtex, cerebelo, tronco, vasos e face de
   corte; a cor-base quente/neutra permanece apresentação estática e o estado
   científico colorido fica em overlay/emissão/opacidade separada.
6. Validar o contrato `onBeforeCompile`, clamps, `NaN`/infinito e fallback WebGL.
7. Aplicar a disciplina às seis vistas, sem forçar o diagrama Eletricidade a
   imitar fotografia nem atribuir anatomia falsa a Célula/Neurônio/Sinapse.
8. Só ativar GTAO em meia resolução no perfil `enhanced` se a GPU física provar
   margem; `baseline` não recebe passe novo. **Concluído:** a medição rejeitou `enhanced`
   (67/64 draws), portanto o passe fica apenas em `overview` realista `cinema`; a Intel
   UHD/D3D11 mediu 67/72 draws e p95 de 8,7 ms sob teto de 50 ms.
9. Gerar matriz final frontal, laterais, superior, oblíqua e coronal, mais seis
   vistas, monocromia, móvel e movimento reduzido. **Concluído:**
   [`artifacts/light-materiality`](../../../artifacts/light-materiality/) registra 16 capturas físicas.
10. Executar auditoria, sincronizar gerador/GIF/manifesto, atualizar README e só
    então promover/mergear. **Parcial:** auditoria, revisão, decisão GTAO e GIF/manifesto/
    README R10-E existem; ainda falta a promoção agregada.

## Gates de segurança

- zero dependência nova sem revisão de pacote, versão, licença e advisory;
- uniformes/material params limitados; valores não finitos ou fora do envelope
  caem para defaults seguros;
- nenhuma URL, textura ou asset externo novo;
- shader não escreve nem retroalimenta estado científico;
- clipping, face de corte e overlay continuam apresentação pura;
- conteúdo de captura não recebe alegação clínica, de paciente ou de atlas;
- `npm audit --omit=dev` registrado separadamente de achados de dev tooling.

## Gates de desempenho

- comparar contra o artefato R10-C no mesmo hardware/driver e protocolo;
- registrar warm-up, 24 amostras, p50/p95, draws, triângulos, texturas e heap por
  vista/perfil;
- `baseline` sem passe adicional e sem custo acima da tolerância versionada;
- remoção de `transmission` precisa mostrar custo igual ou menor;
- nenhuma compilação de shader, alocação ou recriação de material por quadro;
- cinco hashes científicos e hash geométrico R10-D invariantes.

## Gates visuais e acessíveis

- reexecutar invertibilidade pixel→estado, saturação, monocromia e contraste;
- distinguir córtex, cerebelo, tronco e vasos também sem cor;
- impedir highlight especular de apagar sulcos ou texto;
- preservar foco, equivalente textual e movimento reduzido;
- não usar bloom, transparência ou cor para ocultar falha de silhueta/topologia;
- revisão humana registra progresso e lacunas por vista na escala 0–4 da R10-D.

## Comandos mínimos

```bash
npm run typecheck
npm run test
npm run build
npm run audit:material
npm run audit:light-materiality
npm run verify:light-materiality
npm run audit:presentation-budget
npm run verify:presentation-budget
npm run verify:procedural-surface
npm run audit:runtime
npm run check
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
npm audit --omit=dev
npm run sync:brain-gif
npm run verify:brain-gif
```

Testes de GPU física e captura são obrigatórios mesmo quando o CI headless passa.

## Entregáveis

- implementação e testes em `src/render`/camadas proprietárias;
- `artifacts/light-materiality/` com matriz, ambiente e métricas;
- `docs/audits/0.10/AUDIT_0.10_R10_E.md`;
- `docs/reviews/VISUAL_REVIEW_R10_E.md`;
- GIF, manifesto e README sincronizados somente após a captura promovida;
- roadmap apontando R10-F apenas depois de todos os gates.

## Rollback e pronto

Tone mapping e material anterior permanecem atrás de uma reversão atômica durante
o corte. R10-E só está pronto quando segurança, desempenho, acessibilidade,
comparação estética, hashes, gerador visual, README e auditoria concordarem. Uma
imagem “mais bonita” sem esses gates não é promoção.
