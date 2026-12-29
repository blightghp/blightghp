<div align="center">

<img src="assets/profile/header.svg" width="100%" alt="Terminal escuro: sequência de inicialização carrega léxico, gramática e sistema de tipos e exibe blightghp — linguista formalista e engenheiro de software" />

<samp>NO GODS! NO MASTERS!</samp>

</div>

<br />

## `$ whoami`

**Linguista formalista e engenheiro de software.** Tomo a linguagem humana, antes
de tudo, como objeto formal — uma gramática é, a rigor, uma teoria de uma língua —
e submeto o software ao mesmo crivo: um sistema de tipos não passa de uma
gramática de programas, de modo que o teste que reprova o build é, por assim
dizer, a maneira mais honesta de declarar algo *agramatical*.

Não obstante, trabalho naquela fronteira em que a lógica encontra a linguagem e a
computação encontra a biologia, ou seja, num terreno em que o rigor formal
precisa, sem abrir mão de si, conviver com a ambiguidade, com a historicidade e
com a complexidade própria dos fenômenos humanos. Uso código para pensar. Recuso,
contudo, reduzir um fenômeno àquilo que é mais fácil medir.

```rust
#![forbid(unsafe_code)]

/// Uma gramática é uma teoria de uma língua.
/// Um sistema de tipos é uma gramática de programas.
pub struct Blightghp {
    linguistics: (Syntax, Semantics, Logic),
    engineering: (Rust, Wasm, Wgpu, TypeScript),
    masters: Option<Master>, // nem deuses nem mestres: só `None` habita este tipo
}

/// Um tipo sem habitantes.
pub enum Master {}

impl Researcher for Blightghp {
    fn perceive(&self, signal: &Evidence) -> Result<Knowledge, Entropy> {
        signal.parse()?.typecheck()?.falsify()
    }
}
```

<table role="presentation">
  <tr>
    <td width="24%" align="center">
      <a href="#crypto-anarchist-note"><img src="assets/profile/sigil-cat.svg" width="150" alt="Selo crypto-anarchist: gato preto de olhos âmbar, cadeado aberto e asterisco vermelho" /></a>
    </td>
    <td width="52%">
      <samp>// derivação</samp><br />
      Escrevo Rust como quem escreve uma derivação, posto que ali cada passo
      precisa estar licenciado: nenhum passo gratuito, nenhuma conclusão sem
      prova. O que não passa no verificador simplesmente não existe — e o que
      passa, mesmo assim, ainda precisa de evidência.
      <br /><br />
      <samp>// posição</samp><br />
      Privacidade é condição de liberdade; criptografia, uma ferramenta pública.
      E nenhuma infraestrutura, por mais técnica que se pretenda, é neutra
      diante do autoritarismo.
    </td>
    <td width="24%" align="center">
      <img src="assets/profile/sigil-rustacean.svg" width="160" alt="WARNING! RUSTACEAN HERE — caranguejo vermelho em placa de perigo escura" />
    </td>
  </tr>
</table>

## `$ ls ./campos`

| | Campo | O que ele faz neste percurso |
| :-: | :-- | :-- |
| `Σ` | **sintaxe, semântica e lógica** | a arquitetura da gramática — sintaxe de base gerativa, cartografia e nanossintaxe —, a semântica formal e a lógica: a linguagem tomada como matriz, isto é, como o lugar a partir do qual se mapeia o modo como a mente organiza e computa informação |
| `∂` | **cognição e biologia** | os mecanismos cognitivos e neurais da aprendizagem, ou melhor, o ponto em que o modelo formal encontra seu substrato e em que a intervenção educacional, para não ser arbitrária, precisa de fundamento |
| `μ` | **matemática e dados** | álgebra, cálculo, estatística e *machine learning* como instrumentos para pôr à prova hipóteses sobre o processamento linguístico — jamais para substituí-las |
| `λ` | **engenharia e PLN** | Rust, WebAssembly, `wgpu`, Tauri e TypeScript: sistemas determinísticos por meio dos quais a teoria se converte em ferramenta de avaliação e de intervenção na aprendizagem |

## `$ ./alpha-kids --offline`

**ALPHA KIDS** parte de uma ideia simples e, por isso mesmo, exigente: que a
criança aprenda a ler brincando, sem que a brincadeira seja mero verniz. Trata-se
de um jogo de apoio à alfabetização, ancorado na neurociência, para crianças
brasileiras com dislexia ou com dificuldades iniciais de leitura — do nível zero
ao leitor fluente —, pensado para a casa, para a sala de aula e para o
atendimento psicopedagógico. Em outras palavras, é a ciência da linguagem posta a
serviço de quem ainda está aprendendo a decifrá-la.

```text
[ ok ]  local           roda na própria máquina; perfis e progresso ficam nela
[ ok ]  off-line        a escola sem internet também é escola
[ ok ]  privado         nada é compartilhado: criança não é mercadoria
[ ok ]  gratuito        sem anúncio e sem cronômetro punitivo
[ ok ]  código aberto   ao estudo e à auditoria de quem quiser conferir
[ !! ]  estágio alpha   é ferramenta de apoio, não instrumento de diagnóstico
```

[repositório](https://github.com/blightghp/alpha-kids) ·
[baixar o alpha para Windows](https://github.com/blightghp/alpha-kids/releases)

## `$ ls ./forja`

**Unrail** está em fase inicial de desenvolvimento: pesquisa matemática,
algoritmos, um motor de jogos 3D e geração de gráficos realistas — o *unraillibs*
e o *Unrail Motor*, ambos em privado —, tudo erguido como um só colosso em Rust,
Assembly e WebAssembly. A aposta, vale dizer, é oferecer nessa linguagem nova e
segura uma alternativa às engines assentadas sobre C++ e C#. Por enquanto, nada
divulgado: o que há de vir, virá a seu tempo.

**O Sintaticista**, igualmente em desenvolvimento e escrito, também ele, puramente
em Rust, é uma bancada para trabalhar com desenhos derivacionais em sintaxe
formalista: árvores e o que mais a derivação pedir. Uma árvore, afinal, não é
ilustração de rodapé, e sim o registro de uma computação — e a ideia é tratá-la
como tal.

## `$ ./prometheus --status`

**PROMETHEUS** é meu projetinho de fim de semana: um renderizador pequeno, em Rust
e `wgpu`, pensado para ser **leve e econômico**, que desenha o estado de uma
simulação determinística **sem jamais escrever nela**. Sem pressa: uma fase de
cada vez, e cada uma com a sua prova.

[roadmap](docs/planning/ROADMAP.md) ·
[arquitetura](docs/specifications/prometheus/ARCHITECTURE.md) ·
[decisões](docs/specifications/prometheus/DECISIONS.md) ·
[workspace](prometheus/README.md)

<sub><em>Based on an in-development technology. All rights reserved.</em> · <a href="prometheus/LICENSE">licença</a></sub>

## `$ tail -f ./producao.log`

<div align="center">
  <img src="assets/activity_flow.svg?v=5" width="100%" alt="Contribuições públicas no GitHub nas últimas 26 semanas: colunas vermelhas por semana sobre fundo preto, com a semana em curso em branco" />
</div>

<sub>Os últimos seis meses do trabalho público, semana a semana, gerados
localmente — sem SVG remoto — a partir da API GraphQL oficial do GitHub, a cada
dia. Nada aqui antecede o Git: ele não inventa atividade.</sub>

## `$ open ./brain-pro`

<div align="center">

<a href="https://blightghp.github.io/blightghp/">
  <img src="assets/brain.gif?v=ca763b8dc1ae" width="600" alt="BRAIN PRO com superfície encefálica procedural e seis vistas interativas" />
</a>

<sub>▲ Captura versionada do <strong>BRAIN PRO</strong> (R10-E), com <a href="assets/brain-gif.json">manifesto</a> de proveniência. A imagem é ilustrativa (não clínica) e não documenta o renderizador nativo.</sub>

</div>

O **BRAIN PRO** é um caderno executável sobre cérebro, matemática e sistemas: o
motor em Rust/Wasm calcula, e aquilo que ainda é hipótese permanece, sem
disfarce, rotulado como hipótese.
[Abrir o experimento](https://blightghp.github.io/blightghp/) ·
[visão operacional](docs/BRAIN_PRO.md) · [documentação](docs/README.md)

## `$ aplay ./rabm`

<div align="center">

<a href="#rabm-art-note"><img src="assets/profile/patch-rabm.jpg" width="240" alt="Patch R·A·B·M: escudo vermelho sobre fundo preto, com o número 161 e um braço de armadura que estilhaça um fasces a golpe de maça" /></a>

<p><sub><code>o que toca enquanto compila: Red and Anarchist Black Metal</code></sub></p>

<p>
  <em>“We don’t want to be governed by those slack jawed, out of touch, privileged white folk who occupy power — deplatform each and every one of them”</em>
  <br />
  <sub>Order of the Wolf — “A Plague On Conservative Houses”</sub>
</p>

</div>

## `$ ping`

<div align="center">

[![Email](https://img.shields.io/badge/email-0a0a0c?style=for-the-badge&logo=gmail&logoColor=e01b24)](mailto:ghpgois@gmail.com)
[![Lattes](https://img.shields.io/badge/lattes-0a0a0c?style=for-the-badge&logo=google-scholar&logoColor=e8e4da)](http://lattes.cnpq.br/2562964290067145)
[![LinkedIn](https://img.shields.io/badge/linkedin-0a0a0c?style=for-the-badge&logo=linkedin&logoColor=e8e4da)](https://www.linkedin.com/in/gabriel-pinheiro-1a3a9a2a5/)
[![Instagram](https://img.shields.io/badge/instagram-0a0a0c?style=for-the-badge&logo=instagram&logoColor=e01b24)](https://instagram.com/ppgabrielpinheiro)

<sub><code>exit 0 · nenhuma coincidência, só derivações</code></sub>

</div>

<a id="crypto-anarchist-note"></a>
<sub>* <strong><em>anti-fascist</em></strong></sub><br />
<a id="rabm-art-note"></a>
<sub>** <strong><em>Art by <a href="https://hagiophobic.bigcartel.com/">Hagiophobic</a> (HGPHBC)</em></strong></sub>
