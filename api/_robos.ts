/*
  Robôs que se identificam: buscadores, prévias de link, medidores de site e programas. O nome vem no cabeçalho
  User-Agent, que só é lido na hora e não fica guardado. Um robô que finge ser um navegador comum ainda passa.
  "Cubot" é uma marca de celular.
*/
const ROBO =
  /(?<!cu)bot|crawl|spider|slurp|scrap|headless|lighthouse|pagespeed|inspectiontool|googleother|google-read-aloud|mediapartners|facebookexternalhit|meta-externalagent|screenshot|monitor|uptime|phantomjs|puppeteer|playwright|selenium|^(curl|wget|python|node|axios|go-http-client|java|okhttp|ruby|php|libwww)\b/i

export const ehRobo = (userAgent: string | null) => !userAgent?.trim() || ROBO.test(userAgent)
