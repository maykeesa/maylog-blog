/* links da prévia abrem em outra aba; sem o target, o VitePress pegaria o clique e tiraria a pessoa do editor */
export const emOutraAba = (html: string) => html.replace(/<a /g, '<a target="_blank" rel="noopener" ')
