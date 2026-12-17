<div align="center">

<img src="assets/profile/header.svg" width="100%" alt="Terminal escuro: sequência de inicialização carrega léxico, gramática e sistema de tipos e exibe blightghp — linguista formalista e engenheiro de software" />

<samp>TO THE TRAINED EYE, THERE ARE NO COINCIDENCES...</samp>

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
}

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

## `$ ./prometheus --status`

**PROMETHEUS** é meu projetinho de fim de semana: um renderizador pequeno, escrito
em Rust e `wgpu` e pensado para ser **leve e econômico** — vale dizer, para rodar
bem em GPU comum, gastar pouca memória e não desperdiçar quadro. Ele desenha o
estado de uma simulação determinística **sem jamais escrever nela** e tem as
próprias camadas verificadas por máquina. Sem pressa. Uma fase de cada vez, e
cada uma com a sua prova.

```text
PX-0  REINÍCIO       [■■■■]  em andamento   camadas físicas · ponte fail-closed · API pública verificada
PX-1  PONTE          [    ]  planejado      ciência sem janela · cinco hashes · duas plataformas
PX-2  PRIMEIRA LUZ   [    ]  planejado      substrato mesh/camada/película · VRAM volta a zero · selo
PX-3  ATLAS          [    ]  planejado      meshes auditados · proxies de corte · pilha de camadas
PX-4  MATÉRIA        [    ]  planejado      películas de tecido, umidade, translucidez e seção — sem mentir
PX-5  ESCALA         [    ]  condicionado   cenas maiores sem perder leveza
PX-6  FOGO · 1.0     [    ]  condicionado   host, build reproduzível, acessibilidade, auditoria Web × nativo
```

[roadmap](docs/planning/ROADMAP.md) ·
[arquitetura](docs/specifications/prometheus/ARCHITECTURE.md) ·
[decisões](docs/specifications/prometheus/DECISIONS.md) ·
[workspace](prometheus/README.md)

<sub><em>Based on an in-development technology. All rights reserved.</em> · <a href="prometheus/LICENSE">licença</a></sub>

## `$ tail -f ./producao.log`

<div align="center">
  <img src="assets/activity_flow.svg?v=5" width="850" alt="Contribuições públicas no GitHub como fluxo longitudinal de produção" />
</div>

<sub>Traço longitudinal do trabalho público, gerado localmente — sem SVG remoto —
a partir da API GraphQL oficial do GitHub, a cada dia e a cada <code>push</code>
em <code>main</code>. Nada aqui antecede o Git: ele não inventa atividade.</sub>

## `$ open ./brain-pro`

<div align="center">

<a href="https://blightghp.github.io/blightghp/">
  <img src="assets/brain.gif?v=ca763b8dc1ae" width="760" alt="BRAIN PRO com superfície encefálica procedural e seis vistas interativas" />
</a>

<sub>▲ Captura versionada do <strong>BRAIN PRO</strong> Web/Fallback (R10-E): superfície procedural, material regional, luz reversível e seis vistas. O <a href="assets/brain-gif.json">manifesto</a> amarra a captura ao commit de origem, ao motor Rust/Wasm, à ABI v8 e a cinco hashes auditados. A imagem é ilustrativa (não clínica) e não documenta o renderizador nativo.</sub>

</div>

O **BRAIN PRO** é um caderno de aprendizagem executável sobre cérebro, modelagem
matemática e sistemas, no qual um motor determinístico em Rust/Wasm calcula, uma
leitura espacial apresenta e aquilo que ainda é hipótese permanece, sem disfarce,
rotulado como hipótese. [Abrir o experimento](https://blightghp.github.io/blightghp/) ·
[visão operacional](docs/BRAIN_PRO.md) · [documentação](docs/README.md)

## `$ ping`

<div align="center">

[![Email](https://img.shields.io/badge/email-0a0a0c?style=for-the-badge&logo=gmail&logoColor=e01b24)](mailto:ghpgois@gmail.com)
[![Lattes](https://img.shields.io/badge/lattes-0a0a0c?style=for-the-badge&logo=google-scholar&logoColor=e8e4da)](http://lattes.cnpq.br/2562964290067145)
[![LinkedIn](https://img.shields.io/badge/linkedin-0a0a0c?style=for-the-badge&logo=linkedin&logoColor=e8e4da)](https://www.linkedin.com/in/gabriel-pinheiro-1a3a9a2a5/)
[![Instagram](https://img.shields.io/badge/instagram-0a0a0c?style=for-the-badge&logo=instagram&logoColor=e01b24)](https://instagram.com/ppgabrielpinheiro)

<sub><code>exit 0 · nenhuma coincidência, só derivações</code></sub>

</div>

<a id="crypto-anarchist-note"></a>
<sub>* <strong><em>anti-fascist</em></strong></sub>
