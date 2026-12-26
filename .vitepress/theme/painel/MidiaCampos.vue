<script setup lang="ts">
import { computed } from 'vue'
import FilterDropdown, { type Option } from '../components/FilterDropdown.vue'
import { TIPOS, type TipoMidia } from '../lib/midias'
import CampoLinha from './CampoLinha.vue'
import type { CampoMidia, MidiaForm } from './formulario'

/* Uma mídia citada, em linhas como as de um log: tipo, título e só os campos que fazem sentido para o tipo. */
const midia = defineModel<MidiaForm>({ required: true })
const emit = defineEmits<{ tirar: [] }>()

const NOMES: Record<CampoMidia, string> = {
  autor: 'autor', temporada: 'temporada', episodio: 'episódio', capitulo: 'capítulo', pagina: 'página', minuto: 'minuto', link: 'link'
}
const EXEMPLOS: Partial<Record<CampoMidia, string>> = { pagina: '45 ou 45-47', minuto: '12:34', link: 'https://…' }
const POR_TIPO: Record<TipoMidia, CampoMidia[]> = {
  livro: ['autor', 'capitulo', 'pagina', 'link'],
  filme: ['autor', 'minuto', 'link'],
  serie: ['autor', 'temporada', 'episodio', 'minuto', 'link'],
  musica: ['autor', 'minuto', 'link'],
  album: ['autor', 'link'],
  podcast: ['autor', 'episodio', 'minuto', 'link'],
  video: ['autor', 'minuto', 'link'],
  artigo: ['autor', 'pagina', 'link'],
  jogo: ['autor', 'capitulo', 'link'],
  site: ['autor', 'link'],
  link: ['link']
}
const OPCOES: Option[] = Object.entries(TIPOS).map(([value, nomes]) => ({ value, label: nomes.pt }))
const tipo = computed<string | null>({
  get: () => midia.value.tipo,
  set: (v) => {
    if (v) midia.value.tipo = v as TipoMidia
  }
})

/* um campo já preenchido continua à vista ao trocar o tipo */
const campos = computed(() => (Object.keys(NOMES) as CampoMidia[]).filter((c) => POR_TIPO[midia.value.tipo].includes(c) || midia.value[c]))
</script>

<template>
  <div class="midia">
    <div class="tipo">
      <FilterDropdown v-model="tipo" label="tipo" title="tipo de mídia" :options="OPCOES" />
      <button type="button" class="linkbtn" @click="emit('tirar')">tirar</button>
    </div>
    <CampoLinha v-if="midia.tipo !== 'link'" v-model="midia.titulo" nome="título" />
    <CampoLinha
      v-for="c in campos"
      :key="c"
      v-model="midia[c]"
      :nome="NOMES[c]"
      :type="c === 'link' ? 'url' : 'text'"
      :placeholder="EXEMPLOS[c]"
      :autocapitalize="c === 'autor' ? 'words' : 'none'"
    />
  </div>
</template>

<style scoped>
.midia {
  padding: 12px 8px 16px;
  font: 400 13px/1.5 var(--mono);
  border-bottom: 1px solid var(--rule);
}
.tipo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
@media (pointer: coarse) {
  .linkbtn {
    min-height: 40px;
  }
  .tipo :deep(.ddbtn),
  .tipo :deep(.popopt) {
    min-height: 40px;
    align-items: center;
  }
}
</style>
