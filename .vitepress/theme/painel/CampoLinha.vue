<script setup lang="ts">
/* Um campo como uma linha de log: o nome e, na frente, o valor sobre a linha pontilhada. */
defineOptions({ inheritAttrs: false })
const { nome } = defineProps<{ nome: string }>()
const valor = defineModel<string>({ required: true })
</script>

<template>
  <label>
    <span>{{ nome }}</span>
    <input v-model="valor" type="text" v-bind="$attrs" />
  </label>
</template>

<style scoped>
label {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: baseline;
}
label span {
  color: var(--muted);
}
/* a linha pontilhada das listas do site no lugar da caixa */
input {
  width: 100%;
  padding: 6px 2px 4px;
  font: inherit;
  color: var(--ink);
  background: none;
  border: 0;
  border-bottom: 1px dotted var(--muted);
  border-radius: 0;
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
/* no toque: linhas mais altas, e 16 px porque abaixo disso o iPhone dá zoom na página */
@media (pointer: coarse) {
  input {
    min-height: 42px;
    font-size: 16px;
  }
}
</style>
