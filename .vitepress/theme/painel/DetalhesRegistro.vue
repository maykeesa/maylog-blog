<script setup lang="ts">
import { computed } from 'vue'
import { dataValida } from '../../../api/_painel/regras'
import CampoLinha from './CampoLinha.vue'
import CampoSugestao, { type Usado } from './CampoSugestao.vue'
import type { RegistroForm } from './registro'

/* Tema, tags, início, data, série e resumo. O endereço não aparece: ele sai do título, na primeira publicação. */
const { usados } = defineProps<{ usados: Record<'temas' | 'tags' | 'series', Usado[]> }>()
const form = defineModel<RegistroForm>({ required: true })

const partes = (n: number) => (n === 1 ? '1 parte' : `${n} partes`)
const dataRuim = computed(() => [form.value.inicio, form.value.data].some((d) => d.trim() && !dataValida(d.trim())))
</script>

<template>
  <div class="detalhes">
    <CampoSugestao v-model="form.tema" nome="tema" :usados="usados.temas" placeholder="ensaio, crônica, notas…" />
    <CampoSugestao v-model="form.tags" nome="tags" :usados="usados.tags" varios :placeholder="form.tags ? '' : 'digite e escolha, ou crie uma'" />
    <CampoLinha v-model="form.inicio" nome="início" placeholder="a do dia em que salvar" autocomplete="off" />
    <CampoLinha v-model="form.data" nome="publicação" placeholder="a do dia em que publicar" autocomplete="off" />
    <p v-if="dataRuim" class="nota">Use o formato 2026-12-31, com uma data que exista.</p>
    <CampoSugestao
      v-model="form.serie"
      nome="série"
      :usados="usados.series"
      :contagem="partes"
      :placeholder="usados.series.length ? `continuar “${usados.series[0].valor}”?` : 'só para textos em partes'"
    />
    <CampoLinha v-model="form.resumo" nome="resumo" placeholder="sem ele, vale o primeiro parágrafo" />
  </div>
</template>

<style scoped>
.detalhes {
  padding: 8px 8px 16px;
  font: 400 13px/1.5 var(--mono);
}
.nota {
  margin: 4px 0 8px 84px;
  font-size: 12px;
  color: var(--muted);
}
</style>
