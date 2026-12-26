<script setup lang="ts">
import { computed } from 'vue'
import FilterDropdown, { type Option } from '../components/FilterDropdown.vue'
import type { RegistroForm } from './registro'

/* A foto de capa do registro, com o corte e o contraste do pontilhado. */
const form = defineModel<RegistroForm>({ required: true })
const emit = defineEmits<{ foto: [arquivo: File] }>()

const opcoes = (nomes: string[], atual: string): Option[] => [
  { value: null, label: 'automático' },
  /* um corte em números, escrito à mão no arquivo, continua valendo */
  ...[...nomes, ...(atual && !nomes.includes(atual) ? [atual] : [])].map((n) => ({ value: n, label: n }))
]
const cortes = computed(() => opcoes(['topo', 'centro', 'base', 'esquerda', 'direita'], form.value.foco))
const contrastes = computed(() => opcoes(['baixo', 'normal', 'alto'], form.value.contraste))

const escolha = (campo: 'foco' | 'contraste') =>
  computed<string | null>({
    get: () => form.value[campo] || null,
    set: (v) => {
      form.value[campo] = v ?? ''
    }
  })
const foco = escolha('foco')
const contraste = escolha('contraste')

function tirar() {
  Object.assign(form.value, { banner: '', foco: '', contraste: '' })
}
function escolher(e: Event) {
  const input = e.target as HTMLInputElement
  const [arquivo] = input.files ?? []
  input.value = ''
  if (arquivo) emit('foto', arquivo)
}
</script>

<template>
  <div class="banner">
    <template v-if="form.banner">
      <FilterDropdown v-model="foco" label="corte" title="parte da foto que fica" :options="cortes" />
      <FilterDropdown v-model="contraste" label="contraste" title="contraste do pontilhado" :options="contrastes" />
    </template>
    <label class="linkbtn arquivo">
      {{ form.banner ? 'trocar a foto' : '+ escolher uma foto' }}
      <input type="file" accept="image/*" @change="escolher" />
    </label>
    <button v-if="form.banner" type="button" class="linkbtn" @click="tirar">tirar</button>
    <p>{{ form.banner ? 'O corte aparece na prévia. O pontilhado é feito na publicação.' : 'De preferência horizontal. Sem banner, a primeira foto do texto representa o registro.' }}</p>
  </div>
</template>

<style scoped>
.banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  padding: 12px 8px 16px;
  font: 400 13px/1.5 var(--mono);
}
.arquivo {
  position: relative;
  cursor: pointer;
}
.arquivo input {
  position: absolute;
  inset: 0;
  width: 100%;
  font-size: 0;
  opacity: 0;
  cursor: pointer;
}
.arquivo:has(:focus-visible) {
  outline: 2px dashed var(--link);
  outline-offset: 2px;
}
p {
  flex-basis: 100%;
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}
@media (pointer: coarse) {
  .linkbtn,
  .banner :deep(.ddbtn),
  .banner :deep(.popopt) {
    min-height: 40px;
    align-items: center;
  }
  .linkbtn {
    display: inline-flex;
  }
}
</style>
