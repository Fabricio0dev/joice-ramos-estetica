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

O site escolhe sozinho entre a cena 3D (`alto` e `medio`) e a versão `leve`, com imagens da mesma história. Para testar, acrescente `?nivel=alto`, `?nivel=medio` ou `?nivel=leve` ao endereço. O botão "Reduzir movimento", no rodapé, desliga as animações.

## Refazer as artes

- Escultura e bailarina: `python ferramentas/escultura/exportar.py public/modelos` (precisa de `numpy`).
- Imagens da versão leve: abra `/ferramentas/quadros.html` com `npm run dev` e grave com `node ferramentas/gravar-quadros.mjs <pasta>`.

## Licenças

As fontes Kalnia e Commissioner usam a licença SIL OFL (textos em `public/fontes`). O nome, o logotipo e os dados da clínica pertencem a ela.
