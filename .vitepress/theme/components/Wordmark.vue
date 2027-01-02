<script setup lang="ts">
import { withBase } from 'vitepress'

/* O logo maylog_, com o cursor piscando, que leva para a home. O tamanho vem de quem usa, e o "log" é sempre pequeno ao lado do "may". */
</script>

<template>
  <p class="wordmark">
    <a :href="withBase('/')">may<span class="log">log</span><span class="cursor" aria-hidden="true"></span></a>
  </p>
</template>

<style scoped>
.wordmark {
  font-family: var(--mono);
  font-weight: 700;
  font-size: 44px;
  line-height: 1;
  letter-spacing: -0.03em;
  margin: 0;
}
.wordmark a,
.wordmark a:visited {
  color: var(--ink);
  text-decoration: none;
}
.wordmark .log {
  font-weight: 400;
  font-size: var(--log, 0.318em);
}
.cursor {
  display: inline-block;
  width: 0.5em;
  height: 0.09em;
  background: var(--ink);
  vertical-align: baseline;
  margin-left: 2px;
  animation: blink 1.1s steps(1) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
@media (max-width: 560px) {
  .wordmark {
    --log: 0.389em;
    font-size: 36px;
  }
}
</style>
