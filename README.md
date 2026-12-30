# Bem me quero: prévia de site para a Clínica de Estética Joice Ramos

Prévia criada pela Alamar Corp para avaliação da clínica. **Ainda não é o site oficial.**

A página conta uma história só, guiada pela rolagem: a flor de lótus do logotipo sai da água, abre, perde as pétalas no "bem me quer" e vira escultura, vestido, avaliações e a fachada da clínica.

- Endereço da prévia: https://fabricio0dev.github.io/joice-ramos-estetica/
- Tecnologia: Vite, TypeScript, Three.js, GSAP e Lenis
- Conceito e regras visuais: [docs/design/DESIGN-DNA.md](docs/design/DESIGN-DNA.md)
- Origem de cada arte: [assets-README.md](assets-README.md)

## Rodar

```
npm install
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run build` | Gera a pasta `dist`, as páginas legais, o `sitemap.xml` e o `robots.txt` |
| `npm run auditar` | Confere SEO, tamanhos, links e chaves no resultado |
| `npm run preview` e, em outra janela, `npm run medir` | Mede a página como um celular lento |

## Onde mudar cada coisa

| O quê | Arquivo |
|---|---|
| Textos, links e serviços | `index.html` |
| Horário e feriados (a flor abre e fecha por ele) | `src/horario.ts` |
| Dados da empresa e das páginas legais | `empresa.config.json` |
| Câmera e tempo de cada cena | `src/cena/roteiro.ts` |
| Entrada dos textos | `src/historia.ts` |
| Cores e tamanhos | `src/estilo.css` |

## Versões da página

Todo aparelho recebe o 3D, a rolagem e as animações. O que muda é a nitidez:

| Nível | Quem recebe | Como desenha |
|---|---|---|
| `alto` | computador bom | resolução cheia |
| `medio` | celular e computador comuns | contas mais baratas, nitidez ajustada ao vivo |
| `eco` | celular lento (até 4 GB, rede fraca, processador lento) | malhas mais leves e nitidez menor no começo |
| `filme` | sem placa 3D, ou abaixo de 16 quadros por segundo | 203 quadros da própria cena, guiados pela rolagem |

No Android, a cena roda num processo separado (`src/cena/trabalhador.ts`), para a rolagem nunca esperar o 3D. Antes de aparecer, ela mede a placa e já começa na nitidez certa.

Testes: `?nivel=alto`, `medio`, `eco` ou `filme`. `?diagnostico` mostra um painel com quadros por segundo, útil num celular de verdade. `?placa=fraca` aceita desenho por software e `?processo=pagina` desliga o processo separado. O botão "Reduzir movimento", no rodapé, é o único que troca a cena por imagens paradas.

## Refazer as artes

- Escultura e bailarina: `python ferramentas/escultura/exportar.py public/modelos` (precisa de `numpy`).
- Quadros parados (abertura e "Reduzir movimento"): abra `/ferramentas/quadros.html` com `npm run dev` e grave com `node ferramentas/gravar-quadros.mjs <pasta>`.
- Filme da cena: com `npm run dev -- --port 5180` aberto, rode `node ferramentas/gravar-filme.mjs m` e depois `p`. Refaça sempre que a cena mudar.

## Licenças

As fontes Kalnia e Commissioner usam a licença SIL OFL (textos em `public/fontes`). O nome, o logotipo e os dados da clínica pertencem a ela.
