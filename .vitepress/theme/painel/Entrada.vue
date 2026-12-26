<script setup lang="ts">
import SceneArt from '../components/SceneArt.vue'

/* A porta do painel, na linguagem da 404: um registro do que aconteceu, uma cena pontilhada e a linha para entrar. */
const d = new Date()
const n = (v: number) => String(v).padStart(2, '0')
const hora = `[${d.getFullYear()}.${n(d.getMonth() + 1)}.${n(d.getDate())} ${n(d.getHours())}:${n(d.getMinutes())}:${n(d.getSeconds())}]`
const registro = ['GET /admin', 'quem escreve? ainda não', 'a luz fica acesa'].map((l) => `${hora} ${l}`).join('\n')
</script>

<template>
  <main class="entrada">
    <pre>{{ registro }}</pre>
    <SceneArt scene="farol" :ratio="340 / 110" caption />
    <p>Aqui é o lado de dentro do blog, onde os textos são escritos. Só entra quem escreve.</p>
    <!-- o target impede o VitePress de tratar o endereço como uma página do site -->
    <a class="linha" href="/api/painel/entrar" target="_self"><b>entrar com o GitHub</b><i></i>→</a>
    <a class="linha volta" href="/"><b>voltar ao blog</b><i></i>→</a>
  </main>
</template>

<style scoped>
.entrada {
  display: grid;
  margin-top: 28px;
}
pre {
  margin: 0 0 16px;
  padding: 10px 12px;
  overflow-x: auto;
  font: 400 12px/1.7 var(--mono);
  color: var(--muted);
  background: var(--bar);
  border: 1px solid var(--rule);
}
p {
  margin: 18px 0 14px;
}
/* as mesmas linhas das listas do site */
.linha {
  display: flex;
  gap: 8px;
  align-items: baseline;
  padding: 10px 2px;
  font: 400 14px/1.65 var(--mono);
  color: var(--link);
  text-decoration: none;
  border-bottom: 1px dotted var(--rule);
}
.linha:first-of-type {
  border-top: 1px dotted var(--rule);
}
.linha:hover {
  background: var(--bar);
}
.linha:hover b {
  text-decoration: underline;
}
.linha b {
  font-weight: 700;
}
.linha i {
  flex: 1;
  border-bottom: 1px dotted currentColor;
  opacity: 0.35;
  transform: translateY(-4px);
}
.volta,
.volta:visited {
  color: var(--muted);
}
.volta b {
  font-weight: 400;
}
</style>
