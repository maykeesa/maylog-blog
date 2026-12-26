<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { enderecoDe, enderecoValido } from '../../../api/_painel/regras'
import Section from '../components/Section.vue'
import type { TextoSalvo } from './api'
import BannerCampos from './BannerCampos.vue'
import Confirmar from './Confirmar.vue'
import { NOVO } from './copiaLocal'
import DetalhesRegistro from './DetalhesRegistro.vue'
import FolhaTexto from './FolhaTexto.vue'
import { prepararFoto } from './fotos'
import { agora, type Item } from './itens'
import MolduraEditor from './MolduraEditor.vue'
import PreviaRegistro from './PreviaRegistro.vue'
import { montarPreviaRegistro } from './previaRegistro'
import { escreverRegistro, lerRegistro, listaDeTags, type RegistroForm } from './registro'
import { useEdicao } from './useEdicao'

/* Escrever ou editar um registro (um post). */
const { original, todos } = defineProps<{ original?: Item; todos: Item[] }>()
const emit = defineEmits<{ fechar: []; mudou: [sairam: string[], salvo?: TextoSalvo]; publicado: []; apagado: [] }>()

const janela = useTemplateRef<InstanceType<typeof Confirmar>>('janela')
const folha = useTemplateRef<InstanceType<typeof FolhaTexto>>('folha')

const lerSemErro = (arquivo: string): RegistroForm | undefined => {
  try {
    return lerRegistro(arquivo)
  } catch {
    return undefined
  }
}

/* o nome da pasta: sai do título até alguém escrever outro, e trava depois da primeira publicação */
const pastaDe = (t: TextoSalvo | undefined) => t?.caminho.split('/')[1] ?? ''
const jaFoi = (pasta: string) => /^_?\d{3}-/.test(pasta)
function escolhido(t: TextoSalvo | undefined): string | undefined {
  const pasta = pastaDe(t).replace(/^_/, '')
  return t && pasta !== enderecoDe(lerSemErro(t.texto)?.titulo ?? '') ? pasta : undefined
}
const proprio = shallowRef(escolhido(original?.rascunho))
const enderecoFinal = (titulo: string) => proprio.value?.replace(/^-+|-+$/g, '') ?? enderecoDe(titulo)

const edicao = useEdicao<RegistroForm>({
  nome: 'registro',
  original,
  novo: NOVO.arquivos,
  ler: lerRegistro,
  escrever: escreverRegistro,
  corpoIlegivel: (arquivo) => ({ ...lerRegistro(''), corpo: arquivo }),
  banner: (form) => form.banner,
  falta(form, acao) {
    if (!form.titulo.trim()) return 'Falta o título.'
    if (!jaFoi(pastaDe(original?.rascunho ?? original?.publicado)) && !enderecoValido(enderecoFinal(form.titulo))) {
      return 'Confira o endereço, nos detalhes: só letras sem acento, números e hífens.'
    }
    return acao === 'publicar' && !form.corpo.trim() ? 'Falta o texto.' : ''
  },
  outraMudanca: (form, atual) => !!atual && !jaFoi(pastaDe(atual)) && enderecoFinal(form.titulo) !== pastaDe(atual).replace(/^_/, ''),
  extra: (form) => ({ endereco: enderecoFinal(form.titulo) }),
  aoSalvar(salvo) {
    proprio.value = escolhido(salvo)
  },
  confirmar: async (titulo, texto, sim) => (await janela.value?.perguntar({ titulo, texto, sim })) ?? false,
  mudou: (sairam, salvo) => emit('mudou', sairam, salvo),
  terminou: (como) => (como === 'publicado' ? emit('publicado') : emit('apagado'))
})
const { form } = edicao

const fixo = computed(() => {
  const pasta = pastaDe(edicao.atual)
  return jaFoi(pasta) ? `/posts/${pasta.replace(/^_/, '')}/` : undefined
})
const endereco = computed({
  get: () => proprio.value ?? enderecoDe(form.titulo),
  set: (v) => {
    proprio.value = v ? v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-') : undefined
  }
})

/* o que os outros registros já usam, do mais comum para o menos */
const usados = computed(() => {
  const outros = todos.flatMap((i) => lerSemErro((i.rascunho ?? i.publicado)!.texto) ?? [])
  const contar = (valores: string[]) => {
    const vezes = new Map<string, number>()
    for (const v of valores) if (v) vezes.set(v, (vezes.get(v) ?? 0) + 1)
    return [...vezes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v)
  }
  return { temas: contar(outros.map((r) => r.tema)), tags: contar(outros.flatMap((r) => listaDeTags(r.tags))).slice(0, 20), series: contar(outros.map((r) => r.serie)) }
})

const { data: hoje } = agora()
const previa = computed(() => {
  if (edicao.vendoSite) {
    const doSite = lerSemErro(edicao.publicado!.texto)
    return doSite && montarPreviaRegistro(doSite, edicao.publicado!.caminho, hoje)
  }
  if (edicao.ilegivel || !(form.titulo.trim() || form.corpo.trim())) return undefined
  return montarPreviaRegistro(form, edicao.atual?.caminho, hoje)
})

const resumoDetalhes = computed(() => [form.tema || 'sem tema', form.serie].filter(Boolean).join(' · '))

const adicionarFotos = (arquivos: File[]) =>
  edicao.fazer('preparando a foto…', async () => {
    const nomes: string[] = []
    for (const a of arquivos) nomes.push(await prepararFoto(a))
    folha.value?.inserirFotos(nomes)
  })
const trocarBanner = (arquivo: File) =>
  edicao.fazer('preparando o banner…', async () => {
    if (arquivo.type === 'image/gif') throw new Error('O banner não pode ser um gif. Use uma foto em jpg ou png.')
    form.banner = `banner/${await prepararFoto(arquivo)}`
  })
</script>

<template>
  <MolduraEditor :edicao="edicao" voltar="arquivos" @fechar="emit('fechar')" @versao="edicao.versao = $event">
    <template #escrita>
      <FolhaTexto ref="folha" v-model="form.corpo" rotulo="texto do registro" completa @fotos="adicionarFotos">
        <input v-model="form.titulo" class="titulo" type="text" aria-label="título" placeholder="título" autocomplete="off" />
        <input v-model="form.subtitulo" class="subtitulo" type="text" aria-label="subtítulo" placeholder="subtítulo, se quiser" autocomplete="off" />
      </FolhaTexto>
      <Section id="registro-detalhes" class="secao" label="detalhes" :side="resumoDetalhes" fechada>
        <DetalhesRegistro :model-value="form" v-model:endereco="endereco" :usados="usados" :fixo="fixo" />
      </Section>
      <Section id="registro-banner" class="secao" label="banner" :side="form.banner ? 'com foto' : 'opcional'" fechada>
        <BannerCampos :model-value="form" @foto="trocarBanner" />
      </Section>
    </template>
    <template #previa>
      <PreviaRegistro v-if="previa" class="cartao" :registro="previa" />
      <p v-else class="mudo">A prévia aparece aqui.</p>
    </template>
  </MolduraEditor>
  <Confirmar ref="janela" />
</template>

<style scoped>
.titulo,
.subtitulo {
  width: 100%;
  padding: 14px 14px 4px;
  color: var(--ink);
  background: var(--bg);
  border: 0;
  border-radius: 0;
}
.titulo {
  font: 600 26px/1.2 var(--serif);
}
.subtitulo {
  padding: 0 14px 12px;
  font: italic 400 18px/1.4 var(--serif);
  border-bottom: 1px solid var(--rule);
}
.titulo:focus,
.subtitulo:focus {
  outline: 0;
}
.titulo::placeholder,
.subtitulo::placeholder {
  color: var(--muted);
  opacity: 0.6;
}
.secao {
  margin-top: 16px;
}
.secao :deep(.sec-body) {
  padding-top: 0;
}
</style>
