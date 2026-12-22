# TODO

O que ficou para depois. Apague o item quando terminar.

O site está em https://maylog.net (domínio no Squarespace, `www` redirecionando para ele; hospedagem e contador na Vercel), publicado sozinho a cada `git push`.

## melhorias combinadas

- [ ] "ouvindo" do bloco agora se atualizando sozinho pelo Spotify ou stats.fm.
- [ ] Painel para escrever e editar posts pelo navegador (`maylog.net/admin`), sem abrir o projeto nem dar push: um CMS baseado em git (Sveltia CMS, de preferência; Decap CMS é a alternativa mais conhecida), em que cada post salvo vira um commit no GitHub e a Vercel publica sozinha.
  - Login com a conta do GitHub, com o OAuth feito por uma função em `api/`, como a do contador.
  - Coleção dos posts apontando para `posts/<pasta>/index.md`, com os campos do topo (`titulo`, `subtitulo`, `data`, `tema`, `tags`, `banner`, `contraste`, `resumo`) e as imagens indo para a pasta `imagens/` do próprio post.
  - Versão em inglês (`index.en.md`) como segundo idioma do mesmo post.
  - Pensar em como gerar o número da pasta (`003-…`) sozinho, já que o CMS não sabe qual é o próximo.
  - Reduzir as fotos enviadas pelo painel (no envio ou no build), para não subir imagens de vários MB.
  - Rascunhos: ver se dá para usar a pasta com `_` ou um fluxo de revisão, com prévia da Vercel antes de publicar.
  - Escrever no Obsidian e colar no painel: fazer o build entender o jeito do Obsidian, para colar sem converter nada. `![[imagem.jpg]]` e `![[imagem.png|475]]` viram imagem da pasta `imagens/` (com largura, se tiver), e a citação `> “Título” de Autor (ano)` logo depois de uma imagem vira a legenda. As imagens sobem pelo painel com o mesmo nome do Obsidian (nomes com espaço, como `Pasted image 2026….png`, precisam funcionar).

## para depois do blog no ar

- [ ] Comentários.
- [ ] Newsletter por e-mail.

## pontos técnicos conhecidos

- [ ] Testar tudo no navegador e no celular, nos três temas e nos dois idiomas (incluindo o zoom no Firefox).
