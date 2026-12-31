<script setup lang="ts">
import { THEMES, useTheme } from '../composables/useTheme'
import { t } from '../lib/textos'

/* white, dark e sepia, no topo do site e do painel. A escolha é uma só para os dois. */
const { theme, setTheme } = useTheme()
</script>

<template>
  <div class="themes" role="group" :aria-label="t('aria.theme')">
    <button v-for="th in THEMES" :key="th" type="button" :aria-pressed="theme === th" @click="setTheme(th)">{{ th }}</button>
  </div>
</template>

<style scoped>
.themes {
  display: flex;
  gap: 1px;
  align-items: baseline;
}
button {
  font: inherit;
  background: none;
  border: 0;
  color: var(--muted);
  cursor: pointer;
  padding: 2px 3px;
}
button[aria-pressed='true'] {
  color: var(--ink);
  font-weight: 700;
}
button[aria-pressed='true']::before {
  content: '[';
}
button[aria-pressed='true']::after {
  content: ']';
}
</style>
