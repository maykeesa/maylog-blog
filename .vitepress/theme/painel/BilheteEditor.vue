<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { jaPublicado } from '../../../api/_painel/regras'
import BilheteCard from '../components/BilheteCard.vue'
import Section from '../components/Section.vue'
import type { TextoSalvo } from './api'
import Confirmar from './Confirmar.vue'
import { NOVO } from './copiaLocal'
import FolhaTexto from './FolhaTexto.vue'
import { escreverArquivo, lerArquivo, midiaVazia } from './formulario'
import { prepararFoto } from './fotos'
import { agora, type Item, nomeDe } from './itens'
import MidiaCampos from './MidiaCampos.vue'
import MolduraEditor from './MolduraEditor.vue'
import { montarPrevia } from './previa'
import { useEdicao } from './useEdicao'

/* Escrever ou editar um bilhete. */
const { original } = defineProps<{ original?: Item }>()
const emit = defineEmits<{ fechar: []; mudou: [sairam: string[], salvo?: TextoSalvo]; publicado: []; apagado: [] }>()

const janela = useTemplateRef<InstanceType<typeof Confirmar>>('janela')
const folha = useTemplateRef<InstanceType<typeof FolhaTexto>>('folha')

const edicao = useEdicao({
  nome: 'bilhete',
  original,
  novo: NOVO.bilhetes,
  ler: lerArquivo,
  escrever: escreverArquivo,
  corpoIlegivel: (arquivo) => ({ corpo: arquivo, midias: [] }),
  /* a folha em branco já se explica, sem aviso */
  falta: (form) => (form.corpo.trim() ? '' : 'Falta o texto.'),
  confirmar: async (titulo, texto, sim) => (await janela.value?.perguntar({ titulo, texto, sim })) ?? false,
  mudou: (sairam, salvo) => emit('mudou', sairam, salvo),
  terminou: (como) => (como === 'publicado' ? emit('publicado') : emit('apagado'))
})
const { form } = edicao

/* com a seção fechada, a barra ainda conta o que há dentro */
const citadas = computed(() => (form.midias.length ? `${form.midias.length} ${form.midias.length === 1 ? 'mídia' : 'mídias'}` : 'opcional'))

const hoje = agora()
const previa = computed(() => {
  const { atual, publicado } = edicao
  const quando = (atual && (publicado || jaPublicado(atual.texto)) && nomeDe(atual.caminho)) || { id: `${hoje.data}-${hoje.hora.replace(':', '')}`, ...hoje }
  const arquivo = edicao.vendoSite ? publicado!.texto : edicao.arquivo
  if (!edicao.vendoSite && (edicao.ilegivel || !form.corpo.trim())) return undefined
  try {
    return montarPrevia(arquivo, atual?.caminho, quando)
  } catch {
    return undefined
  }
})

const adicionarFotos = (arquivos: File[]) =>
  edicao.fazer('preparando a foto…', async () => {
    const nomes: string[] = []
    for (const a of arquivos) nomes.push(await prepararFoto(a))
    folha.value?.inserirFotos(nomes)
  })
</script>

<template>
  <MolduraEditor :edicao="edicao" voltar="bilhetes" @fechar="emit('fechar')" @versao="edicao.versao = $event">
    <template #escrita>
      <FolhaTexto ref="folha" v-model="form.corpo" rotulo="texto do bilhete" @fotos="adicionarFotos" />
      <Section id="referencias" class="referencias" label="de onde veio" :side="citadas" fechada>
        <MidiaCampos v-for="(m, i) in form.midias" :key="m.chave" v-model="form.midias[i]" @tirar="form.midias.splice(i, 1)" />
        <button type="button" class="linkbtn mais" @click="form.midias.push(midiaVazia())">+ livro, filme, música, link…</button>
      </Section>
    </template>
    <template #previa>
      <p v-for="a in previa?.avisos" :key="a" class="aviso">{{ a }}</p>
      <BilheteCard v-if="previa" class="cartao" :bilhete="previa.bilhete" previa />
      <p v-else class="mudo">A prévia aparece aqui.</p>
    </template>
  </MolduraEditor>
  <Confirmar ref="janela" />
</template>

<style scoped>
.referencias {
  margin-top: 24px;
}
.referencias :deep(.sec-body) {
  padding-top: 0;
}
.mais {
  min-height: 44px;
  padding: 0 8px;
  font: 400 13px/1.5 var(--mono);
}
</style>
