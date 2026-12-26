<script setup lang="ts">
import { useTemplateRef } from 'vue'
import BarraFormatacao from './BarraFormatacao.vue'

/* A caixa do texto, com a barra de formatação em cima. Só para leitura, fica sem a barra. */
const { rotulo, completa = false, leitura = false } = defineProps<{ rotulo: string; completa?: boolean; leitura?: boolean }>()
const texto = defineModel<string>({ required: true })
const emit = defineEmits<{ fotos: [arquivos: File[]] }>()

const campo = useTemplateRef<HTMLTextAreaElement>('campo')
const barra = useTemplateRef<InstanceType<typeof BarraFormatacao>>('barra')
defineExpose({ inserirFotos: (nomes: string[]) => barra.value?.inserirFotos(nomes) })
</script>

<template>
  <div class="caixa" :class="{ completa }">
    <slot />
    <BarraFormatacao v-if="!leitura" ref="barra" :campo="campo" :completa="completa" @fotos="emit('fotos', $event)" />
    <textarea ref="campo" v-model="texto" :readonly="leitura" data-lenis-prevent :aria-label="rotulo" :placeholder="leitura ? undefined : 'Escreva aqui…'"></textarea>
  </div>
</template>

<style scoped>
/* mesma moldura das janelinhas do site; a sombra aparece enquanto se escreve */
.caixa {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--ink);
}
.caixa:has(textarea:focus) {
  box-shadow: 4px 4px 0 var(--ink);
}
textarea {
  display: block;
  flex: 1 0 auto;
  width: 100%;
  min-height: 42vh;
  padding: 14px;
  resize: vertical;
  font: 400 18px/1.55 var(--serif);
  color: var(--ink);
  background: var(--bg);
  border: 0;
  border-radius: 0;
}
.completa textarea {
  min-height: 56vh;
}
textarea:focus {
  outline: 0;
}
textarea[readonly] {
  background: var(--bar);
}
@media (min-width: 900px) {
  textarea[readonly] {
    resize: none;
  }
}
</style>
