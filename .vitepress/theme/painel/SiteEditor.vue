<script setup lang="ts">
import { computed } from 'vue'
import FilterDropdown, { type Option } from '../components/FilterDropdown.vue'
import Section from '../components/Section.vue'
import CampoLinha from './CampoLinha.vue'
import CampoPar from './CampoPar.vue'
import ListaItens from './ListaItens.vue'
import { itemNovo, PERIODOS, type ItemSite } from './siteYml'
import { useSiteYml } from './useSiteYml'

/* Aba dos textos do site que não são posts nem bilhetes: o conteudo/site.yml. */
const { local } = defineProps<{ local: boolean }>()
const { form, pronto, ocupado, erro, aviso, recuperado, mudou, falta, salvar, desfazer } = useSiteYml()

const OPCOES_PERIODO: Option[] = PERIODOS.map((p) => ({ value: p, label: p }))
const OPCOES_IMAGEM: Option[] = [
  { value: 'pontilhado', label: 'pontilhado' },
  { value: 'foto', label: 'foto colorida' },
  { value: 'foto-pb', label: 'foto em preto e branco' }
]
const quantos = (lista: ItemSite[]) => String(lista.length)

/* o usuário do stats.fm costuma ser o do link que já está nas redes */
const usuarioStatsfm = computed(() => form.redes.map((r) => String(r.url).match(/stats\.fm\/(?:user\/)?([\w.-]+)/i)?.[1]).find(Boolean) ?? '')
const usarStatsfm = (item: ItemSite) => Object.assign(item, { statsfm: usuarioStatsfm.value, periodo: PERIODOS[0] })
function largarStatsfm(item: ItemSite) {
  delete item.statsfm
  delete item.periodo
}

const publicado = computed(() => (local ? 'Salvo na pasta conteudo/. Falta o commit e o push.' : 'Publicado. O site mostra assim que a Vercel terminar, em um ou dois minutos.'))
async function publicar() {
  await salvar()
  if (!erro.value) aviso.value = publicado.value
}
</script>

<template>
  <p v-if="!pronto" :class="erro ? 'erro' : 'mudo'" :role="erro ? 'alert' : undefined">{{ erro || ocupado }}</p>
  <div v-else class="site">
    <p v-if="recuperado && mudou" class="aviso">
      {{ recuperado === 'juntou' ? 'O arquivo mudou em outro lugar. O que você tinha mudado aqui foi mantido por cima: confira antes de publicar.' : 'Há alterações deste aparelho que ainda não foram publicadas.' }}
      <button type="button" class="linkbtn" @click="desfazer">desfazer</button>
    </p>

    <Section id="painel-agora" class="secao" label="agora" :side="quantos(form.agora)">
      <ListaItens v-slot="{ item }" v-model="form.agora" nome="agora" mais="item" @novo="form.agora.push(itemNovo({ rotulo: '', valor: '' }))">
        <CampoPar v-model:rotulo="item.rotulo as string" v-model:valor="item.valor as string" :exemplo="'statsfm' in item ? 'aparece se o stats.fm não responder' : 'texto'" />
        <div v-if="'statsfm' in item" class="statsfm">
          <CampoLinha v-model="item.statsfm as string" nome="stats.fm" placeholder="seu usuário" autocapitalize="none" autocomplete="off" />
          <div class="extra">
            <FilterDropdown v-model="item.periodo as string" label="período" title="mais ouvido em" :options="OPCOES_PERIODO" />
            <button type="button" class="linkbtn" @click="largarStatsfm(item)">usar só o texto</button>
          </div>
        </div>
        <!-- o stats.fm só sabe de música: nos outros itens o botão não teria sentido -->
        <button v-else-if="/ouvi/i.test(String(item.rotulo))" type="button" class="linkbtn discreto" @click="usarStatsfm(item)">puxar do stats.fm</button>
      </ListaItens>
      <p class="nota">A data no canto do bloco muda sozinha quando você publica uma alteração aqui.</p>
    </Section>

    <Section id="painel-acompanhando" class="secao" label="acompanhando" :side="quantos(form.acompanhando)">
      <ListaItens v-slot="{ item }" v-model="form.acompanhando" nome="acompanhando" mais="item" @novo="form.acompanhando.push(itemNovo({ nome: '', onde: '', url: '' }))">
        <CampoLinha v-model="item.nome as string" nome="nome" placeholder="canal, blog, podcast…" autocapitalize="none" autocomplete="off" />
        <CampoLinha v-model="item.onde as string" nome="onde" placeholder="youtube, spotify, site…" autocapitalize="none" autocomplete="off" />
        <CampoLinha v-model="item.url as string" nome="link" type="url" placeholder="https://…" />
      </ListaItens>
    </Section>

    <Section id="painel-redes" class="secao" label="redes" :side="quantos(form.redes)" fechada>
      <ListaItens v-slot="{ item }" v-model="form.redes" nome="redes" mais="rede" @novo="form.redes.push(itemNovo({ assunto: '', nome: '', usuario: '', url: '' }))">
        <CampoLinha v-model="item.assunto as string" nome="assunto" placeholder="fotos, jogos, livros…" autocapitalize="none" autocomplete="off" />
        <CampoLinha v-model="item.nome as string" nome="nome" placeholder="instagram" autocapitalize="none" autocomplete="off" />
        <CampoLinha v-model="item.usuario as string" nome="usuário" placeholder="@voce" autocapitalize="none" autocomplete="off" />
        <CampoLinha v-model="item.url as string" nome="link" type="url" placeholder="https://…" />
      </ListaItens>
    </Section>

    <Section id="painel-ficha" class="secao" label="página sobre" :side="quantos(form.ficha)" fechada>
      <ListaItens v-slot="{ item }" v-model="form.ficha" nome="ficha" mais="linha" @novo="form.ficha.push(itemNovo({ rotulo: '', valor: '' }))">
        <CampoPar v-model:rotulo="item.rotulo as string" v-model:valor="item.valor as string" />
      </ListaItens>
      <CampoLinha v-model="form.email" class="solto" nome="e-mail" type="email" placeholder="sem ele, o contato não aparece" />
    </Section>

    <Section id="painel-colofao" class="secao" label="como o site é feito" :side="quantos(form.colofao)" fechada>
      <ListaItens v-slot="{ item }" v-model="form.colofao" nome="como o site é feito" mais="linha" @novo="form.colofao.push(itemNovo({ rotulo: '', valor: '' }))">
        <CampoPar v-model:rotulo="item.rotulo as string" v-model:valor="item.valor as string" />
      </ListaItens>
    </Section>

    <Section id="painel-geral" class="secao" label="geral" fechada>
      <CampoLinha v-model="form.frase" nome="frase" placeholder="embaixo da logo" />
      <div class="extra">
        <FilterDropdown v-model="form.imagem" label="imagem dos posts" title="nas prévias, nos stories e no link dos bilhetes" :options="OPCOES_IMAGEM" />
      </div>
    </Section>

    <footer>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <p v-else-if="ocupado || falta || (aviso && !mudou)" class="mudo estado" role="status">{{ ocupado || falta || aviso }}</p>
      <div class="botoes">
        <button type="button" class="botao forte" :disabled="!mudou || !!falta || !!ocupado" @click="publicar">publicar alterações</button>
        <button v-if="mudou" type="button" class="linkbtn" :disabled="!!ocupado" @click="desfazer">desfazer</button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.site {
  margin-top: 20px;
  font: 400 13px/1.5 var(--mono);
}
.secao {
  margin-top: 16px;
}
.statsfm {
  margin: 4px 0 0 12px;
  padding-left: 10px;
  border-left: 1px solid var(--rule);
}
.extra {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 6px 16px;
  margin-top: 8px;
}
.discreto {
  margin-top: 6px;
  font-size: 12px;
}
.nota {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--muted);
}
footer {
  position: sticky;
  bottom: 0;
  margin-top: 24px;
  padding: 12px 0 max(12px, env(safe-area-inset-bottom, 0px));
  background: var(--bg);
  border-top: 1px solid var(--rule);
}
.estado {
  margin: 0 0 8px;
}
.botoes {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
@media (pointer: coarse) {
  .extra :deep(.ddbtn),
  .extra :deep(.popopt),
  .extra .linkbtn,
  .discreto,
  .botoes .linkbtn {
    min-height: 40px;
    align-items: center;
  }
}
</style>
