<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { withBase } from 'vitepress'
import { data as bilhetes } from '../data/bilhetes.data'
import { data as posts, type Post } from '../data/posts.data'
import { midiaResto } from '../lib/midias'
import { parse, search, segments, snippet, termsFor, type Field } from '../lib/search'
import { useSearch } from '../composables/useSearch'
import { useSearchText } from '../composables/useSearchText'
import { t, entries, type Chave } from '../lib/textos'
import HighlightText from './HighlightText.vue'

const { query, clear } = useSearch()
const { texts, failed, load } = useSearchText()

const q = computed(() => query.value.trim())
const fieldName = (f: Field) => t(`f.${f}` as Chave)
/* sem o texto completo (ainda carregando, ou sem conexão), avisa que a busca não olha dentro dos posts */
const notice = computed(() => (texts.value !== null ? '' : t(failed.value ? 'res.failed' : 'res.loading')))

const textOf = (p: Post) => texts.value?.[p.n] ?? ''

onMounted(load)

/* cada resultado já vem com os trechos marcados, prontos para mostrar */
const rows = computed(() => {
  const crit = parse(query.value)
  const terms = {
    titulo: termsFor(crit, 'título'),
    tema: termsFor(crit, 'tema'),
    tags: termsFor(crit, 'tags'),
    texto: termsFor(crit, 'texto')
  }
  return search(posts, query.value, textOf).map(({ post, where }) => ({
    post,
    dateHit: where.includes('data'),
    tema: segments(post.tema, terms.tema),
    titulo: segments(post.titulo, terms.titulo),
    trecho: segments(snippet(textOf(post), terms.texto) || post.resumo, terms.texto),
    tags: segments(post.tags.map((x) => `#${x}`).join(' '), terms.tags),
    onde: where.map(fieldName).join(', ')
  }))
})

/* um bilhete não tem título, tema nem tags: a busca olha o texto, a data, o autor e as mídias citadas */
const fontes = bilhetes.map((b) => ({
  n: b.id,
  titulo: '',
  subtitulo: [b.autor, ...b.midias.map((m) => m.titulo + midiaResto(m))].filter(Boolean).join(' · '),
  tema: '',
  tags: [],
  dataLog: `${b.data.replace(/-/g, '.')} ${b.hora}`,
  texto: b.texto.replace(/\n+/g, ' '),
  resumo: b.resumo
}))
const doBilhete = computed(() => {
  const terms = termsFor(parse(query.value), 'texto')
  return search(fontes, query.value, (b) => b.texto).map(({ post: b, where }) => ({
    id: b.n,
    dataLog: b.dataLog,
    dateHit: where.includes('data'),
    trecho: segments(snippet(b.texto, terms) || b.resumo, terms),
    fonte: segments(b.subtitulo, terms)
  }))
})
const total = computed(() => {
  const n = doBilhete.value.length
  return [rows.value.length || !n ? entries(rows.value.length) : '', n ? t(n === 1 ? 'res.bil' : 'res.bils', { n }) : ''].filter(Boolean).join(' · ')
})
</script>

<template>
  <section class="results">
    <h2 class="bar">
      <span class="rlbl">▸ {{ t('res.for') }} “{{ q }}”</span>
      <span class="side">{{ total }}</span>
    </h2>
    <p v-if="notice" class="loading">{{ notice }}</p>
    <ul class="res">
      <li v-for="r in rows" :key="r.post.url">
        <a :href="withBase(r.post.url)" @click="clear">
          <span class="rm">
            {{ t('log.n') }} {{ r.post.n }} ·
            <mark v-if="r.dateHit">{{ r.post.dataLog }}</mark><template v-else>{{ r.post.dataLog }}</template>
            · <HighlightText :parts="r.tema" />
          </span>
          <span class="rt"><HighlightText :parts="r.titulo" /></span>
          <span class="rs"><HighlightText :parts="r.trecho" /></span>
          <span class="rw">{{ t('res.found') }}: {{ r.onde }} · tags: <HighlightText :parts="r.tags" /></span>
        </a>
      </li>
      <li v-for="b in doBilhete" :key="b.id">
        <a :href="withBase(`/bilhetes/${b.id}`)" @click="clear">
          <span class="rm">
            {{ t('bil.one') }} ·
            <mark v-if="b.dateHit">{{ b.dataLog }}</mark><template v-else>{{ b.dataLog }}</template>
          </span>
          <span class="rs rb"><HighlightText :parts="b.trecho" /></span>
          <span v-if="b.fonte.length" class="rw"><HighlightText :parts="b.fonte" /></span>
        </a>
      </li>
    </ul>
    <p v-if="!rows.length && !doBilhete.length" class="empty">
      {{ t('res.none', { q }) }} <a :href="withBase('/arquivos')">{{ t('res.archive') }}</a>.
    </p>
  </section>
</template>

<style scoped>
.results {
  margin-top: 40px;
}
.bar {
  padding: 4px 8px;
}
.res {
  list-style: none;
  margin: 0;
  padding: 0;
}
.res li {
  border-bottom: 1px dotted var(--rule);
}
.res a,
.res a:visited {
  display: grid;
  gap: 3px;
  padding: 12px 2px;
  text-decoration: none;
  color: var(--ink);
}
.res a:hover {
  background: var(--bar);
}
.res a:hover .rt {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.rm {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
}
.rt {
  font-weight: 600;
  font-size: 19px;
  line-height: 1.3;
  color: var(--link);
}
.rs {
  font-size: 15px;
  line-height: 1.5;
}
.rb {
  color: var(--link);
}
.res a:hover .rb {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.rw {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--muted);
}
mark {
  background: var(--sel);
  color: inherit;
  padding: 0 1px;
}
.loading {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted);
  margin: 10px 0 0;
}
.empty {
  font-family: var(--mono);
  font-size: 13px;
  color: var(--muted);
  margin: 14px 0 0;
}
</style>
