# Léxico do PROMETHEUS

**Estado:** vigente desde 3 de dezembro de 2026.

Transparência prevalece sobre vocabulário: nomes de pacotes, licenças, APIs,
drivers e padrões aparecem sempre com o nome técnico real.

| Termo | Definição operacional |
| :-- | :-- |
| **PROMETHEUS** | renderizador nativo em Rust/`wgpu` deste repositório (`prometheus/`) |
| **BRAIN PRO** | produto científico-educacional cuja fonte é `brain-engine` |
| **fonte** | simulação determinística que publica quadros; para o BRAIN PRO, `brain-engine` |
| **quadro admitido** | `FrameHeader` aceito pelo `FrameSequencer` de uma sessão |
| **domínio de digest** | rótulo estável de um valor de integridade publicado pela fonte |
| **porta** | *trait* pública que define uma capacidade, com contrato, unidades e orçamento |
| **implementação de referência** | implementação pública e simples de uma porta; oráculo e rollback |
| **tecnologia reservada** | material com todos os direitos reservados que nunca é publicado aqui; ver [política](RESERVED_TECHNOLOGY.md) |
| **camada** | posição física `crates/<camada>/`; decide o que um crate pode importar |
| **fase (PX-n)** | marco do [roadmap](../../planning/ROADMAP.md) definido por prova observável |
| **corte** | menor entrega com contrato, prova e rollback (por exemplo, PX-0.2) |
| **corte geométrico** | plano de clipagem com tampa; não confundir com corte de planejamento |
| **descascar** | reduzir opacidade de camadas superiores preservando seleção e equivalente textual |
| **umidade** | lobo especular secundário parametrizado, `DECORATION`, sem afirmação fisiológica |
| **translucidez** | aproximação de espalhamento subsuperficial, `DECORATION` |
| **selo de proveniência** | rótulo visível da classe `STATE`/`TOPOLOGY`/`DECORATION` |

## O que o programa nunca afirma

| ID | Proibição |
| :-- | :-- |
| PX-N01 | equivalência, clone ou substituição de qualquer motor comercial |
| PX-N02 | paridade de funcionalidade com motores comerciais |
| PX-N03 | dispositivo médico, treinamento clínico validado, apoio a diagnóstico ou reprodução de paciente |
| PX-N04 | realismo visual como evidência biológica |
| PX-N05 | desempenho do motor a partir de medição feita fora dele |
