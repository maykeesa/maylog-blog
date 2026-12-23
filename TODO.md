# TODO

O que ficou para depois. Apague o item quando terminar.

O site está em https://maylog.net (domínio no Squarespace, `www` redirecionando para ele; hospedagem e contador na Vercel), publicado sozinho a cada `git push`.

## melhorias combinadas

- [ ] Painel para escrever e editar posts pelo navegador (`maylog.net/admin`), sem abrir o projeto nem dar push: um CMS baseado em git (Sveltia CMS, de preferência; Decap CMS é a alternativa mais conhecida), em que cada post salvo vira um commit no GitHub e a Vercel publica sozinha.
  - Login com a conta do GitHub, com o OAuth feito por uma função em `api/`, como a do contador.
  - Coleção dos posts apontando para `conteudo/posts/<pasta>/index.md`, com os campos do topo (`titulo`, `subtitulo`, `data`, `tema`, `tags`, `banner`, `contraste`, `resumo`) e as imagens indo para a pasta `imagens/` do próprio post.
  - Versão em inglês (`index.en.md`) como segundo idioma do mesmo post.
  - Pensar em como gerar o número da pasta (`003-…`) sozinho, já que o CMS não sabe qual é o próximo.
  - Reduzir as fotos enviadas pelo painel (no envio ou no build), para não subir imagens de vários MB.
  - Rascunhos: ver se dá para usar a pasta com `_` ou um fluxo de revisão, com prévia da Vercel antes de publicar.
  - Escrever no Obsidian e colar no painel: fazer o build entender o jeito do Obsidian, para colar sem converter nada. `![[imagem.jpg]]` e `![[imagem.png|475]]` viram imagem da pasta `imagens/` (com largura, se tiver), e a citação `> “Título” de Autor (ano)` logo depois de uma imagem vira a legenda. As imagens sobem pelo painel com o mesmo nome do Obsidian (nomes com espaço, como `Pasted image 2026….png`, precisam funcionar).
- [ ] Livro de visitas: uma página `/visitas` (e `/en/`) para deixar recados, como nos sites antigos. Usa o Giscus que já existe, com uma conversa só para ela.
- [ ] Séries: ligar textos em partes, com um campo no topo do post, "parte 2 de 3" na página e links para as outras partes.
- [ ] Versão para imprimir: só o texto e as imagens do post, sem menus, comentários nem rodapé, para ler no papel ou salvar em PDF.
- [ ] Post ao acaso: um link "me surpreenda" no menu. Fazer quando houver uns 10 posts.

## para mais adiante

- [ ] Newsletter por e-mail, com um serviço próprio em Java que outros sistemas também possam usar para enviar e-mails (repositório separado do blog).
  - O serviço organiza (modelos, fila, novas tentativas, histórico) e um provedor entrega (Amazon SES, Resend, Brevo…). Começar com um só, atrás de uma interface `EmailProvider`, para poder trocar depois.
  - Spring Boot e PostgreSQL, com a fila no próprio banco. Cada sistema com chave de API, remetente, modelos e inscritos próprios.
  - Etapa 1, envio: `POST /emails`, com proteção contra envio duplicado. Já serve para qualquer sistema.
  - Etapa 2, inscritos: confirmação por e-mail, descadastro em um clique e lista de bloqueio (endereço inválido ou marcado como spam).
  - Etapa 3, newsletter: ler o `feed.json` do blog, criar um rascunho a cada post novo e enviar depois de aprovado. No blog entra só o formulário de inscrição.
  - Etapa 4, mais de um provedor: Resend como principal e Brevo como reserva, só depois do envio funcionar bem com um. O serviço conta quanto cada um já enviou (os limites grátis são por dia ou por mês) e passa para o próximo quando a cota acaba ou o provedor cai; com todos cheios, a fila espera o dia seguinte.
    - Reservar a vaga da cota no banco, para dois envios não pegarem a mesma.
    - Só trocar de provedor quando ele recusar claramente; se demorar a responder, não reenviar por outro, para não duplicar.
    - Uma lista de bloqueio só, alimentada pelos avisos de todos os provedores, e uma conta por provedor.
  - Cuidados: LGPD (guardar o mínimo, registrar o consentimento, apagar quando pedirem), SPF, DKIM e DMARC no DNS do domínio, e hospedagem com backup fora da Vercel.
- [ ] Aviso de link quebrado: checagem semanal dos links dos posts pelo GitHub Actions. Sem pressa, faz sentido com mais posts.
- [ ] Backup dos comentários: tarefa semanal que salva as conversas do Giscus num arquivo, para uma migração futura. Sem pressa, faz sentido com mais comentários.

## pontos técnicos conhecidos

- [ ] "ouvindo" do bloco agora também no `npm run dev`: um pequeno plugin que atenda `/api/ouvindo` chamando a função de `api/ouvindo.ts`, como o `feedDevServer` já faz com o feed. Hoje as funções de `api/` só rodam na Vercel, e no dev aparece o texto de reserva do `conteudo/site.yml`. O contador fica de fora, para as visitas de teste não contarem.
- [ ] Testar tudo no navegador e no celular, nos três temas e nos dois idiomas (incluindo o zoom no Firefox).
