<script setup lang="ts">
import { computed } from 'vue'
import { dataValida } from '../../../api/_painel/regras'
import CampoLinha from './CampoLinha.vue'
import { listaDeTags, type RegistroForm } from './registro'

/* Tema, tags, data, série, resumo e endereço. O que já foi usado em outros registros aparece embaixo, para escolher. */
const { usados, fixo } = defineProps<{
  usados: { temas: string[]; tags: string[]; series: string[] }
  fixo?: string // o endereço, quando ele não pode mais mudar
}>()
const form = defineModel<RegistroForm>({ required: true })
const endereco = defineModel<string>('endereco', { required: true })

const tags = computed(() => listaDeTags(form.value.tags))
function alternarTag(t: string) {
  form.value.tags = (tags.value.includes(t) ? tags.value.filter((x) => x !== t) : [...tags.value, t]).join(', ')
}
const dataRuim = computed(() => !!form.value.data.trim() && !dataValida(form.value.data.trim()))
</script>

<template>
  <div class="detalhes">
    <CampoLinha v-model="form.tema" nome="tema" placeholder="ensaio, crônica, notas…" autocapitalize="none" />
    <p v-if="usados.temas.length" class="usados">
      <button v-for="t in usados.temas" :key="t" type="button" :aria-pressed="form.tema === t" @click="form.tema = t">{{ t }}</button>
    </p>
    <CampoLinha v-model="form.tags" nome="tags" placeholder="separadas por vírgula" autocapitalize="none" />
    <p v-if="usados.tags.length" class="usados">
      <button v-for="t in usados.tags" :key="t" type="button" :aria-pressed="tags.includes(t)" @click="alternarTag(t)">#{{ t }}</button>
    </p>
    <CampoLinha v-model="form.data" nome="data" placeholder="a do dia em que publicar" autocomplete="off" />
    <p v-if="dataRuim" class="nota">Use o formato 2026-12-31, com uma data que exista.</p>
    <CampoLinha v-model="form.serie" nome="série" placeholder="só para textos em partes" autocapitalize="none" />
    <p v-if="usados.series.length" class="usados">
      <button v-for="s in usados.series" :key="s" type="button" :aria-pressed="form.serie === s" @click="form.serie = form.serie === s ? '' : s">{{ s }}</button>
    </p>
    <CampoLinha v-model="form.resumo" nome="resumo" placeholder="sem ele, vale o primeiro parágrafo" />
    <template v-if="fixo">
      <CampoLinha :model-value="fixo" nome="endereço" readonly />
      <p class="nota">Não muda mais, porque os comentários dependem dele.</p>
    </template>
    <CampoLinha v-else v-model="endereco" nome="endereço" placeholder="sai do título" autocapitalize="none" autocomplete="off" spellcheck="false" />
  </div>
</template>

<style scoped>
.detalhes {
  padding: 8px 8px 16px;
  font: 400 13px/1.5 var(--mono);
}
.usados,
.nota {
  margin: 4px 0 8px 84px;
  font-size: 12px;
  color: var(--muted);
}
.usados {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
}
.usados button {
  padding: 0;
  font: inherit;
  color: var(--link);
  background: none;
  border: 0;
  cursor: pointer;
}
.usados button:hover {
  text-decoration: underline;
}
.usados button[aria-pressed='true'] {
  color: var(--ink);
  background: var(--sel);
}
@media (pointer: coarse) {
  .usados button {
    min-height: 34px;
  }
}
</style>
