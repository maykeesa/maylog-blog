<script setup lang="ts">
import { nextTick, onBeforeUnmount, shallowRef, useTemplateRef } from 'vue'

/*
  Pergunta antes de algo que não tem volta, em uma janelinha como as do site.
  Quem usa chama perguntar() e recebe true ou false; Esc, clicar fora e cancelar valem como não.
*/
export interface Pergunta {
  titulo: string
  texto: string
  sim: string // o que o botão faz: "descartar", "apagar"
}

const janela = useTemplateRef<HTMLDialogElement>('janela')
const pergunta = shallowRef<Pergunta>()
let responder: ((sim: boolean) => void) | undefined

function responderCom(sim: boolean) {
  responder?.(sim)
  responder = undefined
  janela.value?.close()
}

async function perguntar(p: Pergunta): Promise<boolean> {
  responderCom(false)
  pergunta.value = p
  await nextTick()
  return new Promise((resolve) => {
    responder = resolve
    janela.value?.showModal()
  })
}

/* o botão de voltar do celular fecha o editor com a pergunta aberta */
onBeforeUnmount(() => responderCom(false))
defineExpose({ perguntar })
</script>

<template>
  <dialog ref="janela" aria-labelledby="confirmar-titulo" aria-describedby="confirmar-texto" @close="responderCom(false)" @click.self="responderCom(false)">
    <div v-if="pergunta" class="dentro">
      <div class="barra">
        <span id="confirmar-titulo">{{ pergunta.titulo }}</span>
        <button type="button" class="linkbtn x" aria-label="fechar" @click="responderCom(false)">×</button>
      </div>
      <p id="confirmar-texto">{{ pergunta.texto }}</p>
      <div class="acoes">
        <button type="button" class="botao" autofocus @click="responderCom(false)">cancelar</button>
        <button type="button" class="botao forte" @click="responderCom(true)">{{ pergunta.sim }}</button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(420px, calc(100vw - 32px));
  margin: auto;
  padding: 0;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--ink);
  box-shadow: 6px 6px 0 var(--ink);
}
dialog::backdrop {
  background: rgba(0, 0, 0, 0.45);
}
.barra {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 3px 8px;
  font: 400 12px/1.5 var(--mono);
  background: var(--bar);
  border-bottom: 1px solid var(--ink);
}
.x {
  padding: 0 4px;
  font-size: 16px;
  color: var(--ink);
  text-decoration: none;
}
p {
  margin: 0;
  padding: 18px 16px;
  font: 400 14px/1.6 var(--mono);
}
.acoes {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 0 16px 16px;
}
@media (max-width: 560px) {
  .acoes .botao {
    flex: 1;
  }
}
</style>
