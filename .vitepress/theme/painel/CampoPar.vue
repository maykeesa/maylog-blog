<script setup lang="ts">
/* Nome e valor na mesma linha, os dois editáveis, como aparecem no site. */
const { exemplo = 'texto' } = defineProps<{ exemplo?: string }>()
const rotulo = defineModel<string>('rotulo', { required: true })
const valor = defineModel<string>('valor', { required: true })
</script>

<template>
  <div class="par">
    <input v-model="rotulo" class="rotulo" type="text" aria-label="nome" placeholder="nome" autocapitalize="none" autocomplete="off" />
    <input v-model="valor" type="text" :aria-label="rotulo || 'texto'" :placeholder="exemplo" autocomplete="off" />
  </div>
</template>

<style scoped>
.par {
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr);
  gap: 10px;
}
input {
  width: 100%;
  min-width: 0;
  padding: 6px 2px 4px;
  font: inherit;
  color: var(--ink);
  background: none;
  border: 0;
  border-bottom: 1px dotted var(--muted);
  border-radius: 0;
}
.rotulo {
  color: var(--muted);
}
input::placeholder {
  color: var(--muted);
  opacity: 0.6;
}
input:hover {
  border-bottom-color: var(--ink);
}
input:focus {
  outline: 0;
  background: var(--bar);
  border-bottom: 1px solid var(--ink);
}
@media (pointer: coarse) {
  input {
    min-height: 42px;
    font-size: 16px;
  }
}
</style>
