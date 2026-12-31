// Tela "Widget no celular": o link particular da agenda e o pedido pronto para o Claude montar o widget no iPhone ou no Android.
import { html, useState, useEffect, db, q, tentar, copiar, hoje, addDias, dt, haQuanto, Chk } from './lib.js';

// O endereço /agenda/<código> só existe na Vercel: no computador e no endereço antigo (GitHub Pages) o link aponta para lá.
const SITE = /^(localhost|127\.)|\.github\.io$/.test(location.hostname) ? 'https://agende-facil-phi.vercel.app' : location.origin;
const AJUDA = { iphone: 'https://support.claude.com/en/articles/18999074', android: 'https://support.claude.com/en/articles/18999073' };
const ehUnha = e => /nail|unha|esmalt|manicure|pedicure/i.test(`${e.ramo || ''} ${e.nome}`);

/* ---------- o pedido que a pessoa cola no Claude ---------- */
const corDa = empresa => (/^#[0-9a-f]{6}$/i.test(empresa.cor_tema || '') ? empresa.cor_tema : '#5b4bff'); // sem cor escolhida, vale a do Agende Fácil
const enderecoTeste = empresa => `${SITE}/agenda/teste${ehUnha(empresa) ? '-unhas' : ''}`; // agendas inventadas, ver api/agenda.js
const GUARDAR = `Se o teste do widget pedir uma resposta guardada para o meu endereço, guarde a desse endereço público, com a chave ${SITE}/agenda/*`;
export function montarPedido({ empresa, link, aparelho }) {
  const iphone = aparelho === 'iphone', teste = enderecoTeste(empresa);
  return `Crie um widget para a tela inicial do meu celular com a minha agenda do Agende Fácil. Meu celular é ${iphone ? 'um iPhone' : 'Android'}.

O QUE MOSTRAR
- O próximo cliente em destaque: o dia (Hoje, Amanhã ou o dia da semana com a data), a hora, o nome e o que vai ser feito. É o primeiro da lista que ainda não começou. Se só restar quem está sendo atendido, destaque essa pessoa com "Agora".
- Faltando menos de 1 hora, mostre também quanto falta, contando ao vivo. No tamanho pequeno, a contagem fica no lugar do dia. A hora continua aparecendo.
- Um calendário pequeno das próximas semanas, de domingo a sábado, começando nesta, com hoje em destaque e os dias com cliente marcados.${ehUnha(empresa) ? ' Cada dia do calendário é uma unha quadrada: comprida e pintada quando tem cliente, curta e sem esmalte quando está livre. Hoje leva a ponta branca da francesinha e, com cliente, continua comprida e pintada. A base da unha pintada tem a meia-lua clara, para parecer unha mesmo.' : ' Se combinar, use uma forma simples que lembre o meu trabalho.'}
- A lista dos próximos: dia, hora, nome e serviço. Bastam os 10 primeiros. Quem está sendo atendido entra nela como "Agora".
- ${iphone ? 'No tamanho pequeno: só o próximo cliente e, se couber, os 7 dias a partir de hoje. No médio: o próximo cliente e o calendário. No grande: tudo, com 4 clientes por página na lista.' : 'No tamanho pequeno, em vez do calendário, só os 7 dias a partir de hoje. Onde a lista não couber junto, um botão troca o calendário por ela.'}
- Nada pode aparecer cortado. Quando os serviços não couberem inteiros, mostre o primeiro e quantos mais, como "${ehUnha(empresa) ? 'Banho de gel' : 'Atendimento'} +2".
- Sem ninguém marcado, escreva "Agenda livre".
- Se a resposta vier com "ok": false, escreva "Link desligado" e "Crie outro no painel".

VISUAL
- Fundo na cor ${corDa(empresa)}, a cor da minha empresa: ${empresa.nome}${empresa.ramo ? ` (${empresa.ramo})` : ''}. No modo escuro, um tom bem escuro da mesma cor, com letras claras. Bonito, simples e fácil de ler de longe. Todos os textos em português do Brasil.

DE ONDE VÊM OS DADOS
O endereço da minha agenda é particular e só permite ver, não mexe em nada:
${link}
Use esse endereço só no código do widget. Não abra, não teste e não mostre ele na conversa. Para testar, use este, que é público, tem nomes inventados e responde do mesmo jeito (alguém sendo atendido agora e outro cliente em uns 40 minutos):
${teste}
${GUARDAR}
Os outros casos: ${teste}-equipe (a equipe toda), ${teste}-livre (ninguém marcado) e ${teste}-desligado (link desligado).

A resposta é um JSON assim:
{"ok": true, "empresa": "Nome", "profissional": "Ana", "equipe": false, "proximos": [{"data": "2026-12-31", "hora": "14:00", "ate": "15:30", "comeca": "2026-12-31T17:00:00Z", "termina": "2026-12-31T18:30:00Z", "cliente": "Marina D.", "servico": "Manutenção em gel + Nail art", "profissional": "Ana", "link": "${SITE}/?ag=123"}], "dias": {"2026-12-31": 5, "2027-01-02": 3}}

- "proximos" já vem em ordem, com 30 no máximo, e inclui quem está sendo atendido agora. O cliente vem com o primeiro nome e a inicial. Os serviços vêm separados por " + ".
- "dias" diz quantos clientes cada dia tem, do fim do mês passado até daqui a 2 meses, contando quem já foi atendido. Dia que não aparece está livre.
- "data", "hora" e "ate" já estão no horário de São Paulo. "comeca" e "termina" estão em UTC e servem para a contagem.
- Com "equipe": true a agenda é de todos: mostre também quem atende, como "com Ana", junto do nome do cliente.
- O status é sempre 200, mesmo com o link desligado. Qualquer outro é falha passageira: deixe na tela o que já estava. Ignore os campos que não estão aqui.
- Tocar num cliente abre o "link" dele. Tocar no calendário abre ${SITE}/#/agenda (no tamanho pequeno, basta o toque no cliente).
- Atualize a cada 15 minutos.`;
}
const pedidoTroca = (link, empresa) => `No meu widget da agenda do Agende Fácil, troque o endereço da agenda por este, que é particular e só permite ver:
${link}
Use esse endereço só no código do widget. Não abra, não teste e não mostre ele na conversa. Para testar, use ${enderecoTeste(empresa)}, que é público e responde do mesmo jeito. ${GUARDAR}
Não mude mais nada.`;

/* ---------- amostra: como fica na tela do celular, na cor da empresa ---------- */
const brilho = c => c.map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
// tira da cor da empresa os outros tons, escurecendo até o texto ficar fácil de ler sobre ela
function tons(cor) {
  const rgb = [1, 3, 5].map(i => parseInt(cor.slice(i, i + 2), 16) / 255), [r, g, b] = rgb, mx = Math.max(...rgb), d = mx - Math.min(...rgb), L = brilho(rgb);
  const h = !d ? 0 : 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
  const canais = (s, l) => { const a = (d > 0.08 ? s / 100 : 0) * Math.min(l, 100 - l) / 100; return [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }); };
  const tom = (s, l, serve = () => true) => { while (l > 4 && !serve(brilho(canais(s, l)))) l -= 2; return `rgb(${canais(s, l).map(x => Math.round(x * 255)).join(',')})`; };
  if (L > 0.18) {
    const tinta = tom(60, 18, x => contraste(x, L) >= 6);
    return { fundo: cor, tinta, suave: tom(42, 29, x => contraste(x, L) >= 4.5), cheio: tom(75, 38, x => contraste(x, L) >= 2.2 && contraste(x, 1) >= 4.5), noCheio: '#fff', hoje: tinta, noHoje: cor, vazio: L > 0.8 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.5)' };
  }
  const breu = L < 0.06; // fundo quase preto: o dia de hoje vira um tom claro, porque o escuro sumiria
  return { fundo: cor, tinta: '#fff', suave: 'rgba(255,255,255,.88)', cheio: '#fff', noCheio: cor, hoje: breu ? tom(85, 76) : tom(60, 8), noHoje: breu ? tom(60, 10) : '#fff', vazio: 'rgba(255,255,255,.14)' };
}
const UNHA = 'M6.6 0H15.4C19.8 0 21.3 1.8 21.6 5.9L22 19C22 26.4 17.6 30 11 30S0 26.4 0 19L.4 5.9C.7 1.8 2.2 0 6.6 0ZM5.3 27.9C7.5 29.2 14.5 29.2 16.7 27.9 15.4 23.8 6.6 23.8 5.3 27.9Z';
const UNHA_LIVRE = 'M6.6 5H15.4C19.8 5 21.3 6.8 21.6 10.9L22 19C22 26.4 17.6 30 11 30S0 26.4 0 19L.4 10.9C.7 6.8 2.2 5 6.6 5Z';
const FRANCESINHA = 'M6.6 0H15.4C19.8 0 21.3 1.8 21.6 5.9Q11 2.4 .4 5.9C.7 1.8 2.2 0 6.6 0ZM21.6 8.1L22 19C22 26.4 17.6 30 11 30S0 26.4 0 19L.4 8.1Q11 4.6 21.6 8.1Z';
const QUADRO = 'M7 4H15A7 7 0 0 1 22 11V19A7 7 0 0 1 15 26H7A7 7 0 0 1 0 19V11A7 7 0 0 1 7 4Z';
function Amostra({ empresa, servico }) {
  const t = tons(corDa(empresa)), unha = ehUnha(empresa);
  const h = hoje(), semana = dt(h).getDay(), inicio = addDias(h, -semana);
  const cela = i => {
    const n = dt(addDias(inicio, i)).getDate(), x = 20 + (i % 7) * 24, y = 40 + Math.floor(i / 7) * 34, passou = i < semana, eHoje = i === semana, cheio = !passou && (i % 7) !== 0 && i % 5 !== 2;
    return html`<g transform=${`translate(${x} ${y})`}>
      ${passou ? '' : html`<path fill=${eHoje ? t.hoje : cheio ? t.cheio : t.vazio} d=${unha ? (eHoje ? FRANCESINHA : cheio ? UNHA : UNHA_LIVRE) : QUADRO} />`}
      <text x="11" y=${unha ? 20.3 : 19.7} text-anchor="middle" font-size="13" font-weight=${passou ? 400 : 600} fill=${passou ? t.suave : eHoje ? t.noHoje : cheio ? t.noCheio : t.tinta}>${n}</text>
    </g>`;
  };
  const nome = servico.length > 20 ? servico.slice(0, servico.lastIndexOf(' ', 20) > 0 ? servico.lastIndexOf(' ', 20) : 20) : servico;
  return html`
    <svg class="w-amostra" viewBox="0 0 342 162" role="img" aria-label=${`Exemplo do widget: hoje às 14:00, Marina, ${nome}, e um calendário com os dias que têm cliente`}>
      <rect width="342" height="162" rx="26" fill=${t.fundo} />
      ${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((l, i) => html`<text x=${31 + i * 24} y="33" text-anchor="middle" font-size="13" font-weight=${i === semana ? 700 : 400} fill=${i === semana ? t.tinta : t.suave}>${l}</text>`)}
      ${Array.from({ length: 21 }, (_, i) => cela(i))}
      <text x="202" y="35" font-size="15" fill=${t.suave}>Hoje</text>
      <text x="201" y="66" font-size="28" font-weight="700" fill=${t.tinta}>14:00</text>
      <text x="202" y="118" font-size="15" font-weight="600" fill=${t.tinta}>Marina (exemplo)</text>
      <text x="202" y="138" font-size="13" fill=${t.suave}>${nome}</text>
    </svg>`;
}

/* ---------- a tela ---------- */
const PASSOS = {
  iphone: [
    ['No cartão do widget, dentro da conversa, toque em ', html`<b>Permitir</b>`, ' ou ', html`<b>Revisar</b>`, ' (em inglês, Allow ou Review). É isso que deixa o widget ler a sua agenda.'],
    ['Na tela inicial do iPhone, segure o dedo num espaço vazio, toque em ', html`<b>Editar</b>`, ' e depois em ', html`<b>Adicionar Widget</b>`, '.'],
    ['Procure por ', html`<b>Claude</b>`, ', escolha o tamanho e toque em ', html`<b>Adicionar Widget</b>`, '. Se o Claude não estiver na lista, atualize o aplicativo dele.'],
    ['Toque no quadro que apareceu e escolha o widget da sua agenda. Se a lista não abrir, segure o dedo nele e toque em ', html`<b>Editar Widget</b>`, '.'],
  ],
  android: [
    ['No cartão do widget, dentro da conversa, toque em ', html`<b>Permitir</b>`, ' ou ', html`<b>Revisar</b>`, ' (em inglês, Allow ou Review). É isso que deixa o widget ler a sua agenda.'],
    ['No mesmo cartão, escolha o tamanho e toque em ', html`<b>Adicionar à tela inicial</b>`, ' (Add to home screen). Confirme.'],
    ['Se esse botão não aparecer: segure o dedo na tela inicial, toque em ', html`<b>Widgets</b>`, ', procure por ', html`<b>Claude</b>`, ' e arraste para a tela.'],
  ],
};

export function Widget({ ctx }) {
  const [lk, setLk] = useState(undefined); // undefined: carregando; null: sem link; false: não deu para carregar
  const [ap, setAp] = useState(/Android/i.test(navigator.userAgent) ? 'android' : 'iphone');
  const [ver, setVer] = useState(false);
  const [servico, setServico] = useState('Atendimento');
  const acao = async (p_acao, p_equipe = null, ok) => {
    const r = await tentar(async () => ({ l: await q(db.rpc('meu_link_agenda', { p_acao, p_equipe })) }), ok);
    if (r) setLk(r.l || null); else if (p_acao === 'ver') setLk(false);
  };
  useEffect(() => {
    acao('ver');
    db.from('servicos').select('nome').eq('ativo', true).order('ordem').order('nome').limit(1).then(({ data }) => { if (data && data[0]) setServico(data[0].nome); });
  }, []);
  const link = lk ? `${SITE}/agenda/${lk.codigo}` : null;
  const pedido = link ? montarPedido({ empresa: ctx.empresa, link, aparelho: ap }) : '';
  const trocar = () => confirm('Trocar o link? O widget que usa o link de agora para de mostrar a agenda, até você passar o link novo para ele.') && acao('trocar', null, 'Link trocado. O antigo parou de valer.');
  const desligar = () => confirm('Desligar o link? O widget para de mostrar a sua agenda. Você pode criar outro quando quiser.') && acao('desligar', null, 'Link desligado.');
  return html`
    <div class="pagina estreita w-tela">
      <div class="titulo"><div><h1>Widget no celular</h1><p class="mudo">Quem é o próximo cliente e os dias ocupados, direto na tela inicial do celular.</p></div></div>

      <section class="bloco w-topo">
        <${Amostra} empresa=${ctx.empresa} servico=${servico} />
        <p class="mudo peq centro">Exemplo. O seu sai na cor da ${ctx.empresa.nome}, com a sua agenda de verdade.</p>
        <p class="w-precisa"><b>Você precisa de:</b> aplicativo do Claude com plano pago (Pro, Max ou Ultra) e um iPhone com iOS 26.4 ou um celular com Android 12, ou mais novos.</p>
      </section>

      <section class="bloco">
        <h2>1. Crie o link da sua agenda</h2>
        <p>O widget lê a sua agenda por um link só seu. Ele mostra horário, serviço e o primeiro nome do cliente. Telefone, valores e observações ficam de fora.</p>
        ${lk === undefined ? html`<p class="mudo">Carregando…</p>` : lk === false ? html`<p>Não deu para carregar o seu link. Confira a internet.</p><button class="btn sec" onClick=${() => { setLk(undefined); acao('ver'); }}>Tentar de novo</button>` : !lk ? html`<button class="btn" onClick=${() => acao('criar', false, 'Link criado.')}>Criar meu link</button>` : html`
          <p class="w-pronto"><b>Link pronto.</b> Criado em ${new Date(lk.criado_em).toLocaleDateString('pt-BR')}. ${lk.usado_em ? `O widget leu a sua agenda ${haQuanto(lk.usado_em)}.` : 'Nenhum widget leu a sua agenda ainda.'}</p>
          ${ctx.nivel >= 3 ? html`<${Chk} label="Mostrar a agenda de toda a equipe" dica="Sem marcar, aparecem só os seus atendimentos." checked=${lk.equipe} onChange=${e => acao('equipe', e.target.checked, 'Salvo. O widget muda na próxima atualização.')} />` : ''}
          <div class="w-botoes"><button class="btn sec peq" onClick=${trocar}>Trocar o link</button><button class="btn peq perigo-link" onClick=${desligar}>Desligar</button></div>
          <p class="mudo peq">Quem tem o link vê a sua agenda. Não passe para ninguém e não compartilhe a página do widget no Claude, porque o link fica guardado nela. Perdeu o celular? Toque em Desligar.</p>`}
      </section>

      <section class="bloco ${lk ? '' : 'w-espera'}">
        <h2>2. Peça o widget ao Claude</h2>
        <div class="abas" role="group" aria-label="Seu celular">
          <button class=${ap === 'iphone' ? 'on' : ''} aria-pressed=${ap === 'iphone'} onClick=${() => setAp('iphone')}>iPhone</button>
          <button class=${ap === 'android' ? 'on' : ''} aria-pressed=${ap === 'android'} onClick=${() => setAp('android')}>Samsung ou outro Android</button>
        </div>
        <p>Copie o pedido, abra o aplicativo do Claude no celular, cole numa conversa nova e envie. Em alguns minutos o widget aparece na conversa.</p>
        <div class="w-botoes">
          <button class="btn" disabled=${!lk} onClick=${() => copiar(pedido, 'Pedido copiado! Agora cole no Claude.')}>Copiar o pedido</button>
          <a class="btn sec" href="https://claude.ai/new" target="_blank" rel="noopener">Abrir o Claude</a>
          ${lk ? html`<button class="btn link" aria-expanded=${ver} onClick=${() => setVer(!ver)}>${ver ? 'Esconder o pedido' : 'Ver o pedido'}</button>` : ''}
        </div>
        ${!lk ? html`<p class="mudo peq">Crie o link no passo 1 para liberar o pedido.</p>` : ''}
        ${lk && ver ? html`<textarea class="w-pedido" readonly rows="14" aria-label="Pedido para o Claude" value=${pedido} onFocus=${e => e.target.select()}></textarea>` : ''}
        ${lk ? html`<p class="mudo peq">Já tem o widget e trocou o link? <button class="btn link peq w-junto" onClick=${() => copiar(pedidoTroca(link, ctx.empresa), 'Copiado! No Claude, abra o seu widget e cole na conversa dele.')}>Copiar só a troca do link</button></p>` : ''}
      </section>

      <section class="bloco">
        <h2>3. Coloque na tela inicial</h2>
        <ol class="lista-passos">${PASSOS[ap].map(p => html`<li>${p}</li>`)}</ol>
        <p>Pronto: ele se atualiza sozinho, em geral de 15 minutos a 1 hora. Abra o aplicativo do Claude pelo menos uma vez por semana, senão o widget para de atualizar.</p>
        <p class="mudo peq">Cada pessoa faz o seu, porque um widget do Claude não pode ser compartilhado${ctx.nivel >= 4 ? '. Quem trabalha com você encontra esta mesma tela ao entrar na conta dela' : ''}. <a href=${AJUDA[ap]} target="_blank" rel="noopener">Ajuda oficial do Claude (em inglês)</a></p>
      </section>
    </div>`;
}
