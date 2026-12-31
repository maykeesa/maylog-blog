<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { t } from '../lib/textos'
import { useFlash } from '../composables/useFlash'

/* As opções de compartilhar, iguais para posts e bilhetes. Quem usa decide o que vai na imagem e no papel. */
const { url, titulo } = defineProps<{ url: string; titulo: string }>()
const emit = defineEmits<{ story: []; imprimir: [] }>()

const wa = computed(() => 'https://wa.me/?text=' + encodeURIComponent(`${titulo} — ${url}`))
const { message: copied, flash } = useFlash()
const hasNative = shallowRef(false)
onMounted(() => (hasNative.value = typeof navigator.share === 'function'))

async function copy() {
  try {
    await navigator.clipboard.writeText(url)
    flash(t('share.copied'))
  } catch {
    flash(`${t('share.fail')} ${url}`)
  }
}
async function native() {
  try {
    await navigator.share({ title: titulo, url })
  } catch {
    /* cancelado */
  }
}
</script>

<template>
  <div class="share">
    <span class="share-h">{{ t('share.title') }}</span>
    <button type="button" class="linkbtn" @click="copy">{{ copied || t('share.copy') }}</button>
    <span class="sep">·</span>
    <!-- sem o mousedown, o clique não desfaz a seleção do trecho -->
    <button type="button" class="linkbtn" @mousedown.prevent @click="emit('story')">{{ t('share.story') }}</button>
    <span class="sep">·</span>
    <a :href="wa" target="_blank" rel="noopener">whatsapp</a>
    <span class="sep">·</span>
    <button type="button" class="linkbtn" @click="emit('imprimir')">{{ t('share.print') }}</button>
    <template v-if="hasNative">
      <span class="sep">·</span>
      <button type="button" class="linkbtn" @click="native">{{ t('share.more') }}</button>
    </template>
  </div>
</template>

<style scoped>
.share {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  font-family: var(--mono);
  font-size: 13px;
}
.share-h,
.sep {
  color: var(--muted);
}
</style>
