<p align="center">
  <img src="public/apple-touch-icon.png" width="120" alt="Ícone pontilhado do maylog"/>
</p>

<h1 align="center">maylog</h1>

<p align="center">
  Um weblog pessoal, com a estética dos weblogs do começo dos anos 2000.<br>
  <a href="https://maylog.net"><b>maylog.net</b></a>
</p>

<br>

O maylog é um weblog no sentido antigo: um registro. Cada post tem número, data, tema e título, e o site lista tudo como um arquivo de log. Os textos são arquivos Markdown, e o resultado é um site estático feito com VitePress, Vue e TypeScript.

<p align="center">
  <img src=".github/prints/inicio.webp" width="720" alt="Página inicial do maylog no tema claro, com um vulcão pontilhado, o último bilhete e a lista das entradas recentes"/>
</p>

## ✨ O que ele tem

**Leitura**

* Três temas: white, dark e sepia
* Tamanho da página ajustado à tela, ou escolhido pelo leitor
* Sumário com progresso de leitura

<p align="center">
  <img src=".github/prints/temas.webp" alt="O mesmo post nos temas white, dark e sepia, lado a lado"/>
</p>

**Imagens**

* Fotos convertidas em pontilhado de 1 bit durante o build, com corte e contraste escolhidos para cada uma
* 21 cenas pontilhadas sorteadas na página inicial, pintadas com as cores do tema

**Navegação**

* Busca em título, tema, tags e texto dos posts e nos bilhetes, com filtros como `tag:solidão` ou `data:2026.11`
* Arquivo com filtros por tema, tag e ano, que ficam no endereço e podem ser compartilhados
* Posts relacionados por tema e tags
* Séries: textos em partes, ligados entre si
* Bilhetes: textos de poucas linhas entre um post e outro, cada um com a sua página, e feed próprio

**Escrita**

* Painel próprio para escrever pelo celular ou pelo computador, com entrada pelo GitHub
* Prévia ao lado do texto, com a aparência do site
* Rascunhos, inclusive de textos já publicados: a versão do site só muda ao publicar
* Fotos reduzidas no próprio aparelho, sem os dados de localização
* Cada texto salvo vira um commit, com o histórico guardado no repositório dos textos

**Conversa e compartilhamento**

* Comentários pelo GitHub Discussions, com o Giscus
* Imagem para os stories do Instagram, com a capa do post ou uma citação
* Versão para imprimir ou salvar em PDF, só com o texto e as imagens
* Prévia do link, sitemap e feeds em RSS e JSON

Sem anúncios e sem rastreio.

<p align="center">
  <img src=".github/prints/celular.webp" width="720" alt="No celular: a página inicial em sepia, um post em dark e os arquivos em white"/>
</p>

## 🛠️ Como funciona

| Parte | Feita com |
|---|---|
| Site estático e tema próprio | VitePress, Vue 3 e TypeScript |
| Pontilhado, recortes e imagens de prévia | sharp, no build |
| Destaque de código | Shiki, com as cores de cada tema |
| Contador de visitas | função da Vercel com Redis (Upstash) |
| Artista mais ouvido, no bloco "agora" | função da Vercel com os dados do stats.fm |
| Comentários | Giscus |
| Painel para escrever pelo navegador | Vue e funções da Vercel, com entrada pelo GitHub |
| Hospedagem | Vercel, publicada a cada `git push` ou texto novo |

O build confere o topo dos posts: uma data inválida interrompe a publicação e diz em qual post está o erro.

## 📁 Estrutura

```
maylog-blog/
├── conteudo/          ← os textos, em um repositório privado, baixados a cada publicação
│   ├── posts/         ← um post por pasta, com o texto e as imagens
│   ├── bilhetes/      ← textos curtos, um arquivo por bilhete, em pastas por ano
│   ├── cenas/         ← imagens da página inicial, da 404 e da página sobre
│   └── site.yml       ← textos, links e opções do site (os textos e links também se editam no painel)
├── api/               ← funções da Vercel: contador de visitas, artista mais ouvido e painel de escrita
├── scripts/           ← o que busca os textos antes do build, o que gera os ícones e o que roda os testes
├── testes/            ← testes das regras do painel e do contador (npm test)
├── public/            ← ícones e cores dos comentários
└── .vitepress/
    ├── config.ts      ← configuração do site
    ├── leitura/       ← lê e confere os posts, os bilhetes e o site.yml
    ├── markdown/      ← figuras, blocos de código e caixas dos textos
    ├── saida/         ← o que o build gera: imagens pontilhadas, feeds, prévias de link e 404
    └── theme/         ← tema em Vue: páginas, componentes, textos da interface e estilos
```

## 📄 Direitos autorais

Código e textos © 2026 [Mayke Andrade](https://github.com/maykeesa). Todos os direitos reservados.

O repositório é público para consulta. Para usar algum texto ou parte do código, fale comigo antes.
