# TODO

O que ficou para depois. Apague o item quando terminar.

O site está em https://maylog.net (domínio no Squarespace, `www` redirecionando para ele; hospedagem, contador e painel na Vercel), publicado sozinho a cada `git push` e a cada mudança no `maylog-content` que não seja só de rascunho. É lá que o painel (`/admin`) grava.

## testar no iPhone

Antes, fechar e abrir o site, para pegar a versão nova.

- [ ] Seleção nos bilhetes: selecionar um trecho e tocar em "imagem para stories". No topo da imagem deve aparecer "trecho de um bilhete". Se vier o bilhete inteiro, o Safari está desfazendo a seleção no toque.
- [ ] Impressão: tocar em "imprimir ou pdf" pelo atalho da tela inicial, em um post e em um bilhete. Se a janela não abrir ali, tentar pelo Safari.
- [ ] Tema: trocar o tema no painel e ver se o site acompanha, abrindo cada um pelo seu atalho da tela inicial. Pelo navegador é um tema só para os dois; nos atalhos, o iPhone pode guardar um para cada.

## testar no painel do site

Em `maylog.net/admin`, porque só lá dá para ver o salvamento pelo GitHub.

- [ ] Aba site: mudar algo pequeno no "agora" (como o humor) e publicar. Em um ou dois minutos, a home deve mostrar o texto novo e a data de hoje no canto do bloco.
- [ ] Terminar de testar os registros: publicar um novo, mudar o título antes de publicar, tirar do site e apagar. Criar um rascunho e editar um publicado já funcionaram lá; ao salvar o próximo rascunho, ver se o campo "início" veio preenchido.

## quando houver a primeira série

As séries já funcionam pelo campo `serie` no topo do post. Outras melhorias devem aparecer com o uso.

- [ ] Página para cada série (como `/series/caderno-da-solidao`): nome, as partes em ordem com data e resumo, e o link para ela na faixa que os posts já mostram.
- [ ] Marcar uma série como concluída, para o painel parar de sugeri-la no campo "série" de um registro novo. Hoje ele sugere qualquer uma.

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
- [ ] Backup dos comentários: tarefa semanal que salva as conversas do Giscus num arquivo, para uma migração futura. Só quando houver comentários.
- [ ] Blog técnico em `dev.maylog.net`, em português e inglês, quando houver o primeiro texto para ele. Repositório próprio e outro projeto na Vercel; o subdomínio não precisa de outro domínio.
  - Ponto de partida: a tag `com-ingles` deste repositório, a última versão com os dois idiomas. Os textos em inglês do `site.yml` estão no `maylog-content`, no commit `1afd11b`.
  - A tag não recebe as mudanças feitas depois dela. Se já houver muitas, vale partir do blog atual e usar a tag só como referência para recolocar o inglês (`git diff com-ingles`).

## pontos técnicos conhecidos

- [ ] Conferir a validade da chave `CONTENT_TOKEN` no GitHub e anotar a data aqui. Se ela vencer, o site continua no ar, mas nada novo é publicado: o build para e avisa que não conseguiu baixar o `maylog-content`.
- [ ] Testes automáticos das regras do painel (`api/_painel/`): data que não muda, rascunho ao lado do publicado, número e endereço do registro, fotos que mudam de pasta. Até agora foram conferidas com testes temporários, que não ficaram no projeto.
- [ ] Contador de visitas sem os robôs: hoje `api/contador.ts` não olha quem está visitando, então o número inclui os robôs que rodam JavaScript.
- [ ] No `npm run dev`, criar ou publicar um registro recarrega a tela do painel. O texto aberto volta sozinho, e no site isso não acontece.
