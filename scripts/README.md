# Scripts

Ferramentas Node do repositório. Rode sempre pelos comandos `npm run …` de
[`package.json`](../package.json); o caminho do arquivo não é contrato.

```text
scripts/
├── audit/     produz evidência (capturas, relatórios JSON) em artifacts/
├── verify/    gates: conferem evidência, fronteiras, links, política e termos
├── profile/   bots do perfil: grafo de atividade e GIF do README
└── lib/       código compartilhado e mapa de relocação de evidência
```

| Pasta | Comandos | Onde roda |
| :-- | :-- | :-- |
| `audit/` | `audit:runtime`, `audit:hardware`, `audit:material`, `audit:anatomy`, `audit:vascular`, `audit:light-materiality`, `audit:presentation-budget`, `audit:procedural-surface` | localmente, com navegador; `audit:runtime` também em `check` |
| `verify/` | `verify:*`, `check:shadow-replay`, `test:wasm-browser` | `npm run check` e CI |
| `profile/` | `generate:brain-gif`, `stamp:brain-gif`, `verify:brain-gif`; `animate_graph.cjs` | bots descritos em [automação](../docs/quality/AUTOMATION.md) |
| `lib/` | — | importado pelas outras pastas |

Os testes ficam ao lado do módulo (`*.test.js`) e rodam com `npm test`.

Regras:

- Um script que só confere nunca escreve em evidência versionada.
- Evidência de versões encerradas mora em [`legacy/`](../legacy/README.md);
  caminhos antigos citados por ela são resolvidos por
  [`lib/relocations.js`](lib/relocations.js) a partir de
  [`legacy/RELOCATIONS.json`](../legacy/RELOCATIONS.json).
- Os arquivos de `profile/` exigem revisão do mantenedor (CODEOWNERS).
