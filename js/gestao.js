// Gestão: configurações da empresa, financeiro e registro de atividades.
import { html, useState, useEffect, db, q, tentar, toast, copiar, useForm, Campo, Chk, Modal, Imagem, Horarios, horariosValidos, Lista, Selo,
  brl, fData, hoje, addDias, addMeses, linkPublico, FORMAS, MSG_TIPOS, MSG_PADRAO, VARIAVEIS, TIPOS_CAMPO, SeletorRamo, SeletorCor, tipoChavePix, erroChavePix, chavePixNormalizada, pixCopiaCola, QrPix } from './lib.js';

/* ================= configurações ================= */
const op = pares => pares.map(([v, t]) => html`<option value=${v}>${t}</option>`);
const MIN = [[0, 'Desligado'], [5, '5 minutos'], [10, '10 minutos'], [20, '20 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [180, '3 horas'], [360, '6 horas'], [720, '12 horas'], [1440, '1 dia'], [2880, '2 dias']];
const LIMITE = [[7, '7 dias'], [15, '15 dias'], [30, '1 mês'], [60, '2 meses'], [90, '3 meses'], [180, '6 meses'], [365, '12 meses']];
const SIMULT = [[1, '1 agendamento'], [2, '2 agendamentos'], [3, '3 agendamentos'], [5, '5 agendamentos'], [10, '10 agendamentos'], [0, 'Ilimitado']];
const CANCEL = [[60, '1 hora antes'], [120, '2 horas antes'], [180, '3 horas antes'], [360, '6 horas antes'], [720, '12 horas antes'], [1440, '1 dia antes'], [2880, '2 dias antes']];
const INTERVALO = [[5, '5 minutos'], [10, '10 minutos'], [15, '15 minutos'], [20, '20 minutos'], [30, '30 minutos'], [45, '45 minutos'], [60, '1 hora'], [90, '1 hora e 30 minutos'], [120, '2 horas']];
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const ABAS = [['regras', 'Regras de agendamento'], ['empresa', 'Dados da empresa'], ['horarios', 'Horários de funcionamento'], ['datas', 'Datas bloqueadas'],
  ['mensagens', 'Mensagens'], ['pagamentos', 'Pagamentos (PIX e cartão)'], ['campos', 'Campos personalizados']];

export const PaginaAgendamento = ({ ctx }) => html`<${Configuracoes} ctx=${ctx} so="pagina" />`;

export function Configuracoes({ ctx, so }) {
  const [aba, setAba] = useState(so || 'regras');
  const f = useForm(structuredClone(ctx.empresa));
  const [sujo, setSujo] = useState(false);
  const [teste, setTeste] = useState(false); // janela de teste da chave PIX
  const [mpOk, setMpOk] = useState(null); // o Mercado Pago desta empresa está conectado?
  const v = f.v, c = v.config;
  // atualizações sempre a partir do estado mais recente, para duas mudanças seguidas não se sobrescreverem
  const set = (k, x) => { f.setV(o => ({ ...o, [k]: x })); setSujo(true); };
  const cfg = (k, x) => { f.setV(o => ({ ...o, config: { ...o.config, [k]: typeof x === 'function' ? x(o.config[k]) : x } })); setSujo(true); };
  const txt = k => ({ value: v[k] ?? '', onInput: e => set(k, e.target.value) });
  const selCfg = k => ({ value: c[k] ?? '', onChange: e => cfg(k, Number(e.target.value)) });
  const chkCfg = k => ({ checked: !!c[k], onChange: e => cfg(k, e.target.checked) });

  const salvar = async () => {
    if (!v.nome?.trim()) return toast('Informe o nome da empresa.', 'erro');
    if (!/^[a-z0-9-]{2,40}$/.test(v.slug || '')) return toast('O endereço da página deve ter de 2 a 40 letras minúsculas, números ou hífen.', 'erro');
    if (!horariosValidos(v.horarios)) return toast('Confira os horários de funcionamento: o início deve ser antes do fim.', 'erro');
    const direto = pix.ativo && usaPix; // PIX direto na conta da empresa
    if (direto && !String(pix.chave || '').trim()) return toast(usaMp ? 'Informe a chave PIX ou desmarque “PIX direto na sua conta”.' : 'Informe a chave PIX ou desative a cobrança pelo link.', 'erro');
    if (direto && erroChavePix(pix.chave, pix.tipo_chave)) return toast(erroChavePix(pix.chave, pix.tipo_chave), 'erro');
    if (pix.ativo && pix.tipo === 'fixo' && !(Number(pix.valor_fixo) > 0)) return toast('Informe o valor do sinal.', 'erro');
    if (pix.ativo && pix.tipo === 'percentual' && !(Number(pix.percentual) >= 1 && Number(pix.percentual) <= 100)) return toast('O percentual do sinal deve ficar entre 1 e 100.', 'erro');
    const { id, criado_em, ...dados } = v;
    if (direto) dados.config = { ...dados.config, pix: { ...pix, chave: String(pix.chave).trim(), tipo_chave: tipoChavePix(pix.chave, pix.tipo_chave) } };
    Object.keys(dados).forEach(k => { if (dados[k] === '') dados[k] = null; });
    if (await tentar(() => q(db.from('empresas').update(dados).eq('id', id)), 'Configurações salvas.')) {
      setSujo(false); ctx.recarregar();
      if (pix.ativo && usaMp && mpOk === false) toast(`Falta conectar o Mercado Pago: enquanto isso, o cliente ${usaPix ? 'só vê o PIX' : 'não vê a opção de pagar'}.`, 'aviso');
    }
  };
  const testarChave = () => { const e = erroChavePix(pix.chave, pix.tipo_chave); if (e) return toast(e, 'erro'); setTeste(true); };
  const link = linkPublico(v.slug);
  const secoes = c.secoes || {};
  const msg = c.mensagem_pagina || {};
  const pix = c.pix || {};
  const setPix = x => cfg('pix', p => ({ ...(p || {}), ...x }));
  // formas de pagamento aceitas no link: pix.modo é 'manual' (só PIX direto), 'mercadopago' (só Mercado Pago) ou 'ambos'
  const usaPix = pix.modo !== 'mercadopago', usaMp = pix.modo === 'mercadopago' || pix.modo === 'ambos';
  const forma = (qual, e) => {
    const p = qual === 'pix' ? e.target.checked : usaPix, m = qual === 'mp' ? e.target.checked : usaMp;
    if (!p && !m) { e.target.checked = true; return toast('Deixe pelo menos uma forma ligada. Para não cobrar pelo link, desmarque “Cobrar pelo link de agendamento”.', 'erro'); }
    setPix({ modo: p && m ? 'ambos' : m ? 'mercadopago' : 'manual' });
  };

  return html`
    <div class="pagina">
      <div class="titulo">${so ? html`<div><h1>Página de agendamento</h1><p class="mudo">É o que seus clientes veem ao abrir o seu link. A prévia acompanha o que você muda.</p></div>` : html`<h1>Configurações</h1>`}
        ${aba !== 'datas' && aba !== 'campos' ? html`${sujo ? html`<span class="selo parcial">Alterações não salvas</span>` : ''}<button class="btn" onClick=${salvar}>${so ? 'Salvar página' : 'Salvar configurações'}</button>` : ''}
      </div>
      ${so ? '' : html`<div class="abas">${ABAS.map(([k, t]) => html`<button class=${aba === k ? 'on' : ''} onClick=${() => setAba(k)}>${t}</button>`)}</div>`}

      ${aba === 'regras' ? html`
        <section class="bloco">
          <h2>Regras de agendamento</h2>
          <div class="grade2">
            <${Campo} label="Antecedência mínima para agendar" dica="Impede o cliente de marcar em cima da hora."><select ...${selCfg('antecedencia_min')}>${op(MIN)}</select><//>
            <${Campo} label="Limite de tempo da agenda" dica="Até quanto tempo no futuro o cliente pode agendar."><select ...${selCfg('limite_dias')}>${op(LIMITE)}</select><//>
            <${Campo} label="Agendamentos simultâneos por cliente" dica="Quantos agendamentos futuros um cliente pode manter."><select ...${selCfg('limite_agendamentos')}>${op(SIMULT)}</select><//>
            <${Campo} label="Prazo para cancelar ou remarcar" dica="Antecedência exigida para o cliente cancelar ou remarcar."><select ...${selCfg('cancelamento_min')}>${op(CANCEL)}</select><//>
            <${Campo} label="Intervalo de horários" dica="Horários de início mostrados ao cliente. Não altera a duração dos serviços."><select ...${selCfg('intervalo_min')}>${op(INTERVALO)}</select><//>
            <${Campo} label="Cálculo de comissão" dica="Por profissional: percentual do profissional. Por serviço: percentual de cada serviço.">
              <select value=${c.modo_comissao} onChange=${e => cfg('modo_comissao', e.target.value)}><option value="profissional">Por profissional</option><option value="servico">Por serviço</option></select>
            <//>
          </div>
          <${Chk} label="Concluir agendamentos automaticamente" dica="Quando passa do horário final, o agendamento vira “Concluído”." ...${chkCfg('auto_concluir')} />
        </section>
        <section class="bloco">
          <h2>Opções para o cliente</h2>
          <${Chk} label="Opção “Sem preferência” de profissional" dica="O sistema escolhe o profissional com menos agendamentos no dia. Só aparece com 2 ou mais profissionais." ...${chkCfg('sem_preferencia')} />
          <${Chk} label="Seleção de múltiplos serviços" dica="O cliente pode agendar vários serviços de uma vez." ...${chkCfg('multiplos_servicos')} />
          <${Chk} label="Pedir data de nascimento" dica="Mostra o campo ao cliente na hora de agendar." ...${chkCfg('pedir_nascimento')} />
          <${Chk} label="Botão “Enviar agendamento pelo WhatsApp”" dica="Ao finalizar, o cliente pode mandar os detalhes para o WhatsApp da empresa." ...${chkCfg('botao_whatsapp')} />
        </section>
        <section class="bloco">
          <h2>Mensagens para o cliente</h2>
          <${Campo} label="Mensagem exibida após o agendamento" dica="Deixe em branco para não mostrar nada.">
            <textarea rows="3" value=${c.msg_final || ''} onInput=${e => cfg('msg_final', e.target.value)}></textarea>
          <//>
          <${Campo} label="Política de cancelamento" dica="Aparece na tela final do agendamento e nos detalhes, na Área do Cliente.">
            <textarea rows="3" value=${c.msg_politica || ''} onInput=${e => cfg('msg_politica', e.target.value)}></textarea>
          <//>
        </section>` : ''}

      ${aba === 'empresa' ? html`
        <section class="bloco">
          <h2>Dados básicos</h2>
          <div class="grade2">
            <${Campo} label="Nome da empresa" req><input ...${txt('nome')} /><//>
            <${Campo} label="Telefone / WhatsApp" req><input ...${f.tel('telefone')} onInput=${e => set('telefone', e.target.value.replace(/\D/g, '').slice(0, 11))} /><//>
            <${Campo} label="O que a empresa faz"><${SeletorRamo} valor=${v.ramo} onChange=${x => set('ramo', x)} /><//>
            <${Campo} label="CEP"><input ...${txt('cep')} /><//>
            <${Campo} label="Logradouro"><input ...${txt('logradouro')} /><//>
            <${Campo} label="Número"><input ...${txt('numero')} /><//>
            <${Campo} label="Complemento"><input ...${txt('complemento')} /><//>
            <${Campo} label="Bairro"><input ...${txt('bairro')} /><//>
            <${Campo} label="Cidade"><input ...${txt('cidade')} /><//>
            <${Campo} label="Estado"><select ...${txt('estado')} onChange=${e => set('estado', e.target.value)}><option value="">Selecione</option>${UFS.map(u => html`<option value=${u}>${u}</option>`)}</select><//>
          </div>
        </section>
        <section class="bloco">
          <h2>Redes sociais</h2>
          <div class="grade2">
            ${[['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['twitter', 'X (Twitter)']].map(([k, t]) => html`
              <${Campo} label=${'Endereço do ' + t}><input ...${txt(k)} placeholder="https://" /><//>`)}
          </div>
        </section>` : ''}

      ${aba === 'horarios' ? html`
        <section class="bloco">
          <h2>Horários de funcionamento</h2>
          <p class="mudo peq">Os clientes só veem horários dentro do funcionamento da empresa e do expediente de cada profissional. Se mudar aqui, confira também o expediente dos profissionais.</p>
          <${Horarios} valor=${v.horarios} onChange=${h => set('horarios', h)} />
        </section>` : ''}

      ${aba === 'datas' ? html`<${DatasBloqueadas} ctx=${ctx} />` : ''}
      ${aba === 'campos' ? html`<${CamposPersonalizados} ctx=${ctx} />` : ''}

      ${aba === 'mensagens' ? html`
        <section class="bloco">
          <h2>Mensagens de WhatsApp</h2>
          <p class="mudo peq">Modelos usados no botão “Enviar no WhatsApp” de cada agendamento. O botão abre o WhatsApp com a mensagem pronta para o cliente. O disparo automático, sem clique, depende de conectar um provedor de WhatsApp.</p>
          ${MSG_TIPOS.map(([k, t, dica]) => {
            const m = { ...MSG_PADRAO[k], ...((c.mensagens || {})[k] || {}) };
            const setM = x => cfg('mensagens', ms => ({ ...(ms || {}), [k]: { ...MSG_PADRAO[k], ...((ms || {})[k] || {}), ...x } }));
            return html`
              <div class="modelo">
                <${Chk} label=${t} dica=${dica} checked=${m.ativo !== false} onChange=${e => setM({ ativo: e.target.checked })} />
                ${m.ativo !== false ? html`<textarea rows="4" value=${m.texto} onInput=${e => setM({ texto: e.target.value })}></textarea>` : ''}
              </div>`;
          })}
        </section>
        <section class="bloco">
          <h2>Variáveis</h2>
          <p class="mudo peq">Use nas mensagens: cada uma é trocada pelo valor real na hora do envio. Clique para copiar.</p>
          <div class="chips">${VARIAVEIS.map(([x, t]) => html`<button type="button" class="chip" title=${t} onClick=${() => copiar(x, 'Variável copiada!')}>${x}</button>`)}</div>
        </section>` : ''}

      ${aba === 'pagamentos' ? html`
        <section class="bloco">
          <h2>Pagamento no link de agendamento</h2>
          <${Chk} label="Cobrar pelo link de agendamento" checked=${!!pix.ativo} onChange=${e => setPix({ ativo: e.target.checked })}
            dica="Depois de confirmar o agendamento, o cliente vê o valor e a forma de pagar." />
          ${pix.ativo ? html`
            <div class="grade2">
              <${Campo} label="Quanto cobrar">
                <select value=${pix.tipo || 'total'} onChange=${e => setPix({ tipo: e.target.value, ...(e.target.value === 'percentual' && !pix.percentual ? { percentual: 50 } : {}) })}>${op([['total', 'Valor total do agendamento'], ['fixo', 'Sinal fixo'], ['percentual', 'Sinal percentual']])}</select>
              <//>
              ${pix.tipo === 'fixo' ? html`<${Campo} label="Valor do sinal (R$)" req><input type="number" min="0" step="0.01" value=${pix.valor_fixo ?? ''} onInput=${e => setPix({ valor_fixo: e.target.value })} /><//>` : ''}
              ${pix.tipo === 'percentual' ? html`<${Campo} label="Percentual do agendamento (%)" req><input type="number" min="1" max="100" value=${pix.percentual ?? ''} onInput=${e => setPix({ percentual: e.target.value })} /><//>` : ''}
            </div>
            ${pix.tipo === 'fixo' || pix.tipo === 'percentual' ? html`
              <${Chk} label="O cliente pode escolher pagar o valor completo" checked=${pix.cliente_escolhe !== false} onChange=${e => setPix({ cliente_escolhe: e.target.checked })}
                dica="Na hora de pagar, ele escolhe entre só o sinal e o valor completo de uma vez. Desmarcado, o link cobra só o sinal." />` : ''}
            <h3>Formas de pagamento</h3>
            <p class="mudo peq">Ligue uma ou as duas. Com as duas ligadas, o cliente escolhe na hora de pagar: PIX direto na sua conta ou cartão pelo Mercado Pago.</p>
            <${Chk} label="PIX direto na sua conta" checked=${usaPix} onChange=${e => forma('pix', e)}
              dica="Sem taxa. O dinheiro cai no banco dono da chave; você confere e registra o pagamento no agendamento." />
            ${usaPix ? html`
              <div class="forma-pg">
                <p class="mudo peq">O cliente vê o QR code e o código copia e cola da chave desta empresa.</p>
                <div class="grade2">
                  <${Campo} label="Tipo da chave">
                    <select value=${tipoChavePix(pix.chave, pix.tipo_chave)} onChange=${e => setPix({ tipo_chave: e.target.value })}>${op([['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['email', 'E-mail'], ['telefone', 'Telefone'], ['aleatoria', 'Aleatória']])}</select>
                  <//>
                  <${Campo} label="Chave PIX" req dica="Confira se o tipo ao lado é o mesmo da chave. Um celular precisa estar como Telefone, senão o banco recusa o QR code."><input value=${pix.chave || ''} onInput=${e => setPix({ chave: e.target.value })} /><//>
                  <${Campo} label="Nome do recebedor" dica="Como aparece no banco. Até 25 letras, sem acentos."><input value=${pix.nome || ''} onInput=${e => setPix({ nome: e.target.value })} placeholder=${v.nome} /><//>
                  <${Campo} label="Cidade do recebedor"><input value=${pix.cidade || ''} onInput=${e => setPix({ cidade: e.target.value })} placeholder=${v.cidade || ''} /><//>
                </div>
                <${Chk} label="Mostrar botão “Enviar comprovante pelo WhatsApp”" checked=${pix.botao_comprovante !== false} onChange=${e => setPix({ botao_comprovante: e.target.checked })} />
                <div class="linha"><button type="button" class="btn sec" onClick=${testarChave}>Testar esta chave</button>
                  <span class="mudo peq">Abre o QR code de R$ 1,00 para você conferir no app do banco antes de usar com clientes.</span></div>
                ${teste ? html`<${TestePix} pix=${pix} empresa=${v} onClose=${() => setTeste(false)} />` : ''}
              </div>` : ''}
            <${Chk} label="Cartão pelo Mercado Pago" checked=${usaMp} onChange=${e => forma('mp', e)}
              dica="Crédito em até 12 vezes, com baixa automática. O Mercado Pago cobra a taxa dele por venda." />
            ${usaMp ? html`<div class="forma-pg"><${MercadoPago} link=${link} onEstado=${setMpOk} soCartao=${usaPix} /></div>` : ''}
            <${Campo} label="Instruções" dica="Texto mostrado ao cliente junto do pagamento.">
              <textarea rows="2" value=${pix.instrucoes || ''} onInput=${e => setPix({ instrucoes: e.target.value })}></textarea>
            <//>` : ''}
        </section>` : ''}

      ${aba === 'pagina' ? html`
       <div class="editor-pagina">
        <div>
        <section class="bloco">
          <h2>Link e status</h2>
          <div class="grade2">
            <${Campo} label="Status da página de agendamento" dica="Desativada, os clientes não conseguem marcar horários.">
              <select value=${v.pagina_ativa ? '1' : '0'} onChange=${e => set('pagina_ativa', e.target.value === '1')}><option value="1">Ativada</option><option value="0">Desativada</option></select>
            <//>
            <${Campo} label="Endereço da página" dica="Só letras minúsculas, números e hífen.">
              <input value=${v.slug} onInput=${e => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
            <//>
          </div>
          <div class="linha"><input readonly value=${link} />
            <button class="btn sec" onClick=${() => copiar(link, 'Link copiado!')}>Copiar</button><a class="btn sec" href=${link} target="_blank">Abrir</a></div>
          ${sujo ? html`<p class="mudo peq">Salve para o link passar a valer com as alterações.</p>` : ''}
        </section>
        <section class="bloco">
          <h2>Aparência</h2>
          <div class="grade2">
            <${Campo} label="Logo" dica="Imagem quadrada, de 500 × 500 px ou maior. Ela aparece em formato arredondado."><${Imagem} valor=${v.logo_url} onChange=${u => set('logo_url', u)} pasta=${v.id} redonda /><//>
            <${Campo} label="Imagem de capa (banner)" dica="Imagem deitada, na proporção 3:1. Tamanho ideal: 1920 × 640 px. Deixe o que importa no centro e evite textos: o celular corta as laterais, o computador corta em cima e embaixo, e a parte de baixo fica atrás do cartão com o nome."><${Imagem} valor=${v.capa_url} onChange=${u => set('capa_url', u)} pasta=${v.id} /><//>
            <${Campo} label="Texto abaixo do nome da empresa"><input ...${txt('slogan')} /><//>
          </div>
          <${Campo} label="Cor do sistema e da página" dica="Vale para o seu painel e para a página que seus clientes veem.">
            <${SeletorCor} valor=${v.cor_tema} onChange=${x => set('cor_tema', x)} />
          <//>
        </section>
        <section class="bloco">
          <h2>Fotos da empresa</h2>
          <p class="mudo peq">Aparecem em uma galeria na página de agendamento: o espaço, trabalhos realizados, a equipe. Até 12 fotos.</p>
          <${Galeria} fotos=${c.galeria || []} pasta=${v.id} onChange=${x => cfg('galeria', x)} />
        </section>
        <section class="bloco">
          <h2>Conteúdo</h2>
          <${Chk} label="Mensagem personalizada" dica="Mostrada no topo da página de agendamento para todos os visitantes."
            checked=${!!msg.ativo} onChange=${e => cfg('mensagem_pagina', { ...msg, ativo: e.target.checked })} />
          ${msg.ativo ? html`
            <div class="grade2 recuo">
              <${Campo} label="Tipo"><select value=${msg.tipo} onChange=${e => cfg('mensagem_pagina', { ...msg, tipo: e.target.value })}>
                ${op([['info', 'Informação'], ['aviso', 'Aviso'], ['urgente', 'Urgente'], ['promo', 'Promoção']])}</select><//>
              <${Campo} label="Título"><input value=${msg.titulo || ''} onInput=${e => cfg('mensagem_pagina', { ...msg, titulo: e.target.value })} /><//>
            </div>
            <${Campo} label="Texto" cls="recuo"><textarea rows="2" value=${msg.texto || ''} onInput=${e => cfg('mensagem_pagina', { ...msg, texto: e.target.value })}></textarea><//>` : ''}
          <h3>Seções exibidas na página</h3>
          <${Chk} label="Botão “Agendar agora” (sempre ativo)" checked disabled />
          ${[['servicos', 'Serviços'], ['equipe', 'Equipe'], ['localizacao', 'Localização'], ['horarios', 'Horários de funcionamento'], ['redes', 'Redes sociais']].map(([k, t]) => html`
            <${Chk} label=${t} checked=${secoes[k] !== false} onChange=${e => cfg('secoes', { ...secoes, [k]: e.target.checked })} />`)}
        </section>
        </div>
        <aside>
          <div class="celular">
            <div class="previa-pagina" style=${`--tema:${v.cor_tema}`}>
              <div class="pp-capa" style=${v.capa_url ? `background-image:url('${v.capa_url}')` : ''}></div>
              <div class="pp-cartao">
                <div class="pp-logo" style=${v.logo_url ? `background-image:url('${v.logo_url}')` : ''}>${v.logo_url ? '' : (v.nome || '?')[0]}</div>
                <b>${v.nome}</b><small>${v.slogan}</small><span class="pp-btn">Agendar agora</span>
              </div>
              ${msg.ativo && (msg.titulo || msg.texto) ? html`<div class="pp-recado"><b>${msg.titulo}</b>${msg.texto}</div>` : ''}
              <div class="pp-secoes">${[['servicos', 'Serviços'], ['equipe', 'Equipe'], ['localizacao', 'Localização'], ['horarios', 'Horários'], ['redes', 'Redes sociais']]
                .filter(([k]) => secoes[k] !== false).map(([, t]) => html`<span>${t}</span>`)}</div>
            </div>
          </div>
          <div class="pp-status"><${Selo} tipo=${v.pagina_ativa ? 'ok' : 'nao'}>${v.pagina_ativa ? 'Página no ar' : 'Página desativada'}<//><a href=${link} target="_blank">Abrir página</a></div>
        </aside>
       </div>` : ''}
    </div>`;
}

function Galeria({ fotos, pasta, onChange }) {
  const [env, setEnv] = useState(false);
  const enviar = async e => {
    const arqs = [...e.target.files].slice(0, 12 - fotos.length);
    if (!arqs.length) return;
    setEnv(true);
    const novas = [];
    await tentar(async () => {
      for (const a of arqs) {
        if (a.size > 8 * 1024 * 1024) throw new Error('Cada foto deve ter até 8 MB.');
        const caminho = `${pasta}/${crypto.randomUUID()}.${(a.name.split('.').pop() || 'jpg').toLowerCase()}`;
        const { error } = await db.storage.from('imagens').upload(caminho, a);
        if (error) throw new Error(error.message);
        novas.push(db.storage.from('imagens').getPublicUrl(caminho).data.publicUrl);
      }
    });
    if (novas.length) onChange([...fotos, ...novas]);
    setEnv(false);
    e.target.value = '';
  };
  return html`
    <div class="galeria-ed">
      ${fotos.map(u => html`<div class="foto-ed" style=${`background-image:url('${u}')`}>
        <button type="button" aria-label="Remover foto" onClick=${() => onChange(fotos.filter(x => x !== u))}>×</button></div>`)}
      ${fotos.length < 12 ? html`<label class="foto-add">${env ? 'Enviando…' : '+ Adicionar fotos'}
        <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange=${enviar} disabled=${env} /></label>` : ''}
    </div>`;
}

// Dias inteiros sem atendimento: da empresa toda (feriado) ou de uma pessoa só (folga, férias).
// quem = '' (ainda não escolheu), 'todos' (empresa inteira) ou o id de um profissional.
function DatasBloqueadas({ ctx }) {
  const [ls, setLs] = useState(null);
  const [profs, setProfs] = useState([]);
  const [novo, setNovo] = useState(false);
  const f = useForm({ quem: '', data_inicio: hoje(), data_fim: hoje(), motivo: '' });
  const v = f.v;
  const carregar = () => tentar(async () => setLs(await q(db.from('bloqueios').select('*').is('hora_inicio', null).order('data_inicio'))));
  useEffect(() => { carregar(); tentar(async () => setProfs(await q(db.from('profissionais').select('id,nome,ativo').order('nome')))); }, []);
  const ativos = profs.filter(p => p.ativo);
  const equipe = ativos.length > 1; // com uma pessoa só, bloquear a empresa e bloquear a pessoa dá no mesmo
  const dono = b => (b.profissional_id ? profs.find(p => p.id === b.profissional_id)?.nome || 'Profissional' : 'Toda a empresa');
  const abrir = () => { f.setV({ quem: equipe ? '' : 'todos', data_inicio: hoje(), data_fim: hoje(), motivo: '' }); setNovo(true); };
  const salvar = async () => {
    if (!v.quem) return toast('Escolha quem não vai atender nessas datas.', 'erro');
    if (v.data_fim < v.data_inicio) return toast('A data de fim deve ser igual ou depois da de início.', 'erro');
    const pessoa = ativos.find(p => p.id === v.quem);
    if (await tentar(() => q(db.from('bloqueios').insert({ empresa_id: ctx.empresa.id, profissional_id: v.quem === 'todos' ? null : v.quem,
      data_inicio: v.data_inicio, data_fim: v.data_fim, motivo: v.motivo.trim() || null })),
      pessoa ? `Datas bloqueadas na agenda de ${pessoa.nome}.` : 'Datas bloqueadas.')) { setNovo(false); carregar(); }
  };
  const remover = async b => {
    if (!confirm(equipe || b.profissional_id ? `Remover este bloqueio de datas (${dono(b)})?` : 'Remover este bloqueio de datas?')) return;
    if (await tentar(() => q(db.from('bloqueios').delete().eq('id', b.id)), 'Bloqueio removido.')) carregar();
  };
  const comQuem = equipe || (ls || []).some(b => b.profissional_id);
  const efeito = !v.quem ? 'Escolha uma pessoa para bloquear só a agenda dela.'
    : v.quem === 'todos' ? 'Ninguém da empresa recebe agendamentos nessas datas.'
    : 'Só a agenda dessa pessoa fica bloqueada. O restante da equipe continua recebendo agendamentos.';
  return html`
    <section class="bloco">
      <div class="titulo"><h2>Datas bloqueadas</h2><button class="btn" onClick=${abrir}>Adicionar nova data</button></div>
      <p class="mudo peq">${equipe ? 'Dias inteiros sem atendimento: da empresa toda, como feriados, ou de uma pessoa só, como folgas e férias.' : 'Dias inteiros em que a empresa não atende, como feriados e férias.'} Para bloquear só algumas horas, use “Bloquear horário” na Agenda.</p>
      <div class="tabela-rolagem"><table>
        <thead><tr>${comQuem ? html`<th>Quem não atende</th>` : ''}<th>Data de início</th><th>Data de término</th><th>Motivo</th><th></th></tr></thead>
        <tbody>
          ${ls && ls.length === 0 ? html`<tr><td colspan=${comQuem ? 5 : 4} class="mudo centro">Nenhuma data bloqueada.</td></tr>` : ''}
          ${(ls || []).map(b => html`<tr>${comQuem ? html`<td>${b.profissional_id ? dono(b) : html`<b>Toda a empresa</b>`}</td>` : ''}<td>${fData(b.data_inicio)}</td><td>${fData(b.data_fim)}</td><td>${b.motivo || '—'}</td>
            <td><button class="btn link peq" onClick=${() => remover(b)}>Remover</button></td></tr>`)}
        </tbody>
      </table></div>
      ${novo ? html`
        <${Modal} titulo="Bloquear datas" onClose=${() => setNovo(false)} largura=${460}
          rodape=${html`<span class="espaco"></span><button class="btn sec" onClick=${() => setNovo(false)}>Fechar</button><button class="btn" onClick=${salvar}>Bloquear datas</button>`}>
          ${equipe ? html`
            <${Campo} label="Quem não vai atender" req dica=${efeito}>
              <select value=${v.quem} onChange=${e => f.set('quem', e.target.value)}>
                <option value="" disabled>Escolha…</option>
                ${ativos.map(p => html`<option value=${p.id}>${p.nome}</option>`)}
                <option value="todos">Toda a empresa</option>
              </select>
            <//>` : ''}
          <div class="grade2">
            <${Campo} label="Data de início" req><input type="date" ...${f.txt('data_inicio')} /><//>
            <${Campo} label="Data de fim" req><input type="date" ...${f.txt('data_fim')} /><//>
          </div>
          <${Campo} label="Motivo"><input ...${f.txt('motivo')} placeholder="Opcional" /><//>
        <//>` : ''}
    </section>`;
}

const TIPOS_CHAVE = { cpf: 'CPF', cnpj: 'CNPJ', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Chave aleatória' };
// Mostra o mesmo QR code que o cliente recebe, com R$ 1,00, para o dono conferir a chave no app do banco.
function TestePix({ pix, empresa, onClose }) {
  return html`
    <${Modal} titulo="Testar a chave PIX" onClose=${onClose} largura=${460}>
      <div class="teste-pix">
        <p>É este o QR code que o seu cliente recebe, aqui com o valor de <b>R$ 1,00</b>.</p>
        <${QrPix} codigo=${pixCopiaCola(pix, 1, empresa.nome, empresa.cidade)} />
        <dl class="resumo">
          <div><dt>Tipo da chave</dt><dd>${TIPOS_CHAVE[tipoChavePix(pix.chave, pix.tipo_chave)]}</dd></div>
          <div><dt>Chave enviada ao banco</dt><dd>${chavePixNormalizada(pix.chave, pix.tipo_chave)}</dd></div>
        </dl>
        <ol class="lista-passos">
          <li>Abra o app de um banco que <b>não</b> seja o da conta dona desta chave. O banco não deixa pagar para a própria conta.</li>
          <li>Entre em Pix e leia o QR code, ou cole o código copiado.</li>
          <li>Confira o nome que o banco mostrar. Se for o seu, está tudo certo e nem precisa concluir o pagamento.</li>
        </ol>
        <p class="recado aviso">O banco disse que a chave não existe ou que o QR code é inválido? Então essa chave não está cadastrada no Pix. No app do banco que vai receber, entre em Pix, abra “Minhas chaves”, copie a chave como aparece lá e escolha aqui o mesmo tipo.</p>
      </div>
    <//>`;
}

// Cada empresa conecta a própria conta do Mercado Pago: a credencial fica guardada no servidor, separada por empresa.
// soCartao: a empresa também recebe PIX direto na conta, então a página do Mercado Pago oferece só cartão.
function MercadoPago({ link, onEstado, soCartao }) {
  const [st, setSt] = useState(null); // o que está guardado aqui: { conectado, teste }
  const [conta, setConta] = useState(null); // o que o Mercado Pago respondeu sobre a credencial
  const [tok, setTok] = useState('');
  const [oc, setOc] = useState(false);
  const conferir = async () => {
    setConta(null);
    const { data, error } = await db.functions.invoke('pagamentos', { body: { acao: 'conta' } });
    const r = error || !data || data.erro ? { falhou: true } : data;
    setConta(r);
    return r;
  };
  const carregar = async jaConferida => {
    const s = await tentar(() => q(db.rpc('mp_conectado')));
    if (!s || s === true) return;
    setSt(s);
    if (onEstado) onEstado(!!s.conectado);
    if (!s.conectado) setConta(null); else if (!jaConferida) conferir();
  };
  useEffect(() => { carregar(); }, []);
  const desconectar = async () => {
    if (!confirm('Desconectar o Mercado Pago? Os clientes deixam de conseguir pagar com cartão pelo link.')) return;
    if (await tentar(() => q(db.rpc('mp_salvar_token', { p_token: '' })), 'Mercado Pago desconectado.')) carregar();
  };
  const conectar = async () => {
    const t = tok.trim();
    if (/^(APP_USR|TEST)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return toast('Essa é a Public Key. Copie o Access Token, que fica logo abaixo dela e é mais comprido.', 'erro');
    setOc(true);
    if (await tentar(() => q(db.rpc('mp_salvar_token', { p_token: t })))) {
      setTok('');
      const r = await conferir();
      if (r.recusada) { // credencial errada não fica guardada: o cliente veria o botão de pagar e daria erro
        await tentar(() => q(db.rpc('mp_salvar_token', { p_token: '' })));
        toast('O Mercado Pago não aceitou essa credencial. Copie o Access Token de produção inteiro e tente de novo.', 'erro');
        await carregar();
      } else {
        toast(r.falhou ? 'Credencial guardada, mas não deu para conferir com o Mercado Pago agora. Toque em “Conferir conexão” daqui a pouco.'
          : `Mercado Pago conectado${r.nome ? ` à conta de ${r.nome}` : ''}.`, r.falhou ? 'aviso' : 'ok');
        await carregar(true);
      }
    }
    setOc(false);
  };
  const ligado = !!(st && st.conectado), ct = ligado ? conta : null;
  return html`
    <p class="mudo peq">O cliente paga na página do Mercado Pago e o agendamento recebe a baixa sozinho. O dinheiro vai para a conta do Mercado Pago desta empresa. Cada empresa conecta a própria conta: nada se mistura com as outras.
      ${soCartao ? '' : ' Sem o PIX direto ligado, o cliente também pode pagar por PIX nessa página, com a taxa do Mercado Pago.'}</p>
    <div class="mp-conta">
      ${st == null ? html`<span class="mudo">Verificando…</span>` : !ligado ? html`<span class="selo parcial">Não conectado</span>`
        : ct && ct.recusada ? html`<span class="selo nao">Credencial recusada pelo Mercado Pago</span>`
        : html`<span class="selo ok">Conectado${st.teste ? ' (credencial de teste)' : ''}</span>`}
      ${ct && ct.nome ? html`<span>Conta: <b>${ct.nome}</b></span>` : ''}
      ${ct && ct.cartao != null ? html`<span class="selo ${ct.cartao ? 'ok' : 'parcial'}">Cartão ${ct.cartao ? 'liberado' : 'indisponível'}</span>` : ''}
      ${!soCartao && ct && ct.pix != null ? html`<span class="selo ${ct.pix ? 'ok' : 'parcial'}">PIX ${ct.pix ? 'liberado' : 'sem chave no Mercado Pago'}</span>` : ''}
      ${ligado ? html`<button type="button" class="btn link peq" disabled=${conta == null} onClick=${conferir}>${conta == null ? 'Conferindo…' : 'Conferir conexão'}</button>
        <button type="button" class="btn link peq perigo" onClick=${desconectar}>Desconectar</button>` : ''}
    </div>
    ${ct && ct.recusada ? html`<p class="recado urgente">Enquanto a credencial estiver recusada, os clientes não conseguem pagar${soCartao ? ' com cartão' : ''}. Cole de novo o Access Token de produção.</p>` : ''}
    ${ct && ct.falhou ? html`<p class="mudo peq">Não deu para conferir com o Mercado Pago agora. Toque em “Conferir conexão” daqui a pouco.</p>` : ''}
    ${!soCartao && ct && ct.pix === false ? html`<p class="mudo peq">Para o cliente também poder pagar por PIX nessa página, cadastre uma chave PIX dentro da conta do Mercado Pago.</p>` : ''}
    ${st != null && !ligado ? html`
      <ol class="lista-passos">
        <li>Abra o <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noopener">painel de integrações do Mercado Pago</a> com a conta da empresa. Ela precisa ser uma conta Negócio, no CPF ou no CNPJ.</li>
        <li>Crie uma aplicação (o nome pode ser “Agendamentos”) e escolha pagamentos online com Checkout Pro.</li>
        <li>Dentro dela, abra “Credenciais de produção”. Se pedir para ativar, informe o ramo e, no campo do site, o seu link de agendamento: <b>${link}</b></li>
        <li>Copie o Access Token (começa com APP_USR-), cole aqui embaixo e toque em Conectar.</li>
      </ol>` : ''}
    <${Campo} label=${ligado ? 'Trocar a credencial (Access Token)' : 'Access Token'} dica="Fica guardado no servidor, só para esta empresa, e não aparece mais nesta tela.">
      <div class="linha"><input type="password" autocomplete="off" value=${tok} onInput=${e => setTok(e.target.value)} placeholder="APP_USR-…" />
        <button type="button" class="btn sec" disabled=${!tok.trim() || oc} onClick=${conectar}>${oc ? 'Conferindo…' : 'Conectar'}</button></div>
    <//>
    <p class="mudo peq">Depois de conectar, toque em “Salvar configurações” para a opção valer no link.</p>`;
}

function CamposPersonalizados({ ctx }) {
  const [ls, setLs] = useState(null);
  const [ed, setEd] = useState(null);
  const carregar = () => tentar(async () => setLs(await q(db.from('campos_personalizados').select('*').order('ordem').order('nome'))));
  useEffect(() => { carregar(); }, []);
  const salvar = async () => {
    if (!ed.nome.trim()) return toast('Informe o nome do campo.', 'erro');
    const dados = { nome: ed.nome.trim(), tipo: ed.tipo, obrigatorio: !!ed.obrigatorio, ordem: Number(ed.ordem) || 0 };
    const ok = await tentar(() => q(ed.id ? db.from('campos_personalizados').update(dados).eq('id', ed.id)
      : db.from('campos_personalizados').insert({ ...dados, empresa_id: ctx.empresa.id })), 'Campo salvo.');
    if (ok) { setEd(null); carregar(); }
  };
  const remover = async c => {
    if (!confirm(`Remover o campo “${c.nome}”? As respostas já registradas continuam nos agendamentos.`)) return;
    if (await tentar(() => q(db.from('campos_personalizados').delete().eq('id', c.id)), 'Campo removido.')) carregar();
  };
  return html`
    <section class="bloco">
      <div class="titulo"><h2>Campos personalizados</h2><button class="btn" onClick=${() => setEd({ nome: '', tipo: 'texto', obrigatorio: false, ordem: (ls || []).length + 1 })}>Adicionar campo</button></div>
      <p class="mudo peq">Informações extras pedidas ao cliente no momento do agendamento. Ficam visíveis no agendamento e no cadastro do cliente.</p>
      <div class="tabela-rolagem"><table>
        <thead><tr><th>Ordem</th><th>Nome</th><th>Tipo</th><th>Obrigatório</th><th></th></tr></thead>
        <tbody>
          ${ls && ls.length === 0 ? html`<tr><td colspan="5" class="mudo centro">Nenhum campo personalizado ainda.</td></tr>` : ''}
          ${(ls || []).map(c => html`<tr class="clicavel" onClick=${() => setEd(c)}><td>${c.ordem}</td><td>${c.nome}</td><td>${(TIPOS_CAMPO.find(t => t[0] === c.tipo) || [])[1] || c.tipo}</td><td>${c.obrigatorio ? 'Sim' : 'Não'}</td>
            <td><button class="btn link peq perigo" onClick=${e => { e.stopPropagation(); remover(c); }}>Remover</button></td></tr>`)}
        </tbody>
      </table></div>
      ${ed ? html`
        <${Modal} titulo=${ed.id ? 'Editar campo' : 'Adicionar campo'} onClose=${() => setEd(null)} largura=${460}
          rodape=${html`<span class="espaco"></span><button class="btn sec" onClick=${() => setEd(null)}>Cancelar</button><button class="btn" onClick=${salvar}>Salvar campo</button>`}>
          <${Campo} label="Nome do campo" req dica="Exemplo: Alergias, Como nos conheceu, Placa do veículo."><input value=${ed.nome} onInput=${e => setEd({ ...ed, nome: e.target.value })} /><//>
          <div class="grade2">
            <${Campo} label="Tipo"><select value=${ed.tipo} onChange=${e => setEd({ ...ed, tipo: e.target.value })}>${op(TIPOS_CAMPO)}</select><//>
            <${Campo} label="Ordem"><input type="number" value=${ed.ordem} onInput=${e => setEd({ ...ed, ordem: e.target.value })} /><//>
          </div>
          <${Chk} label="Preenchimento obrigatório" checked=${!!ed.obrigatorio} onChange=${e => setEd({ ...ed, obrigatorio: e.target.checked })} />
        <//>` : ''}
    </section>`;
}

/* ================= financeiro ================= */
const CAT_DESPESA = ['Salário', 'Comissão', 'Aluguel', 'Contas Fixas (Água, Luz, Internet)', 'Produtos', 'Sistema', 'Prestadores de Serviço', 'Marketing', 'Tarifas Bancárias', 'Impostos', 'Outros'];
const REC = { dias: n => b => addDias(b, n), semanas: n => b => addDias(b, 7 * n), quinzenas: n => b => addDias(b, 14 * n), meses: n => b => addMeses(b, n), anos: n => b => addMeses(b, 12 * n) };

export function Financeiro({ ctx }) {
  const [ls, setLs] = useState(null);
  const [de, setDe] = useState(hoje().slice(0, 8) + '01');
  const [ate, setAte] = useState(addDias(addMeses(hoje().slice(0, 8) + '01', 1), -1));
  const [tipo, setTipo] = useState('');
  const [ed, setEd] = useState(null);
  const carregar = () => tentar(async () => setLs(await q(db.from('lancamentos').select('*, cliente:clientes(nome)').gte('data', de).lte('data', ate).order('data', { ascending: false }).order('id', { ascending: false }))));
  useEffect(() => { carregar(); }, [de, ate]);
  const soma = (t, s) => (ls || []).filter(l => l.tipo === t && (!s || l.status === s)).reduce((x, l) => x + Number(l.valor), 0);
  const receitas = soma('receita', 'pago'), despesas = soma('despesa', 'pago'), pendente = soma('despesa', 'pendente');
  return html`
    <div class="pagina larga">
      <div class="titulo"><h1>Financeiro</h1>
        <button class="btn sec" onClick=${() => setEd({ tipo: 'despesa', data: hoje(), categoria: '', descricao: '', valor: '', forma_pagamento: 'Pix', status: 'pago', rec: false, vezes: 2, periodo: 'meses' })}>Nova despesa</button>
        <button class="btn" onClick=${() => setEd({ tipo: 'receita', data: hoje(), categoria: 'Manual', descricao: '', valor: '', forma_pagamento: 'Pix', status: 'pago' })}>Nova receita</button>
      </div>
      <div class="cartoes">
        <div class="cartao"><span>Receitas</span><b class="sobe">${brl(receitas)}</b></div>
        <div class="cartao"><span>Despesas</span><b class="desce">${brl(despesas)}</b><small class="mudo">${brl(pendente)} pendente</small></div>
        <div class="cartao"><span>Lucro</span><b>${brl(receitas - despesas)}</b></div>
      </div>
      <${Lista} linhas=${ls && ls.filter(l => !tipo || l.tipo === tipo)} nomeArquivo="financeiro" onLinha=${l => setEd({ ...l, descricao: l.descricao || '' })}
        filtros=${html`
          <label class="filtro">De <input type="date" value=${de} onInput=${e => e.target.value && setDe(e.target.value)} /></label>
          <label class="filtro">Até <input type="date" value=${ate} onInput=${e => e.target.value && setAte(e.target.value)} /></label>
          <select value=${tipo} onChange=${e => setTipo(e.target.value)}><option value="">Receitas e despesas</option><option value="receita">Receitas</option><option value="despesa">Despesas</option></select>`}
        colunas=${[
          { label: 'Tipo', txt: l => (l.tipo === 'receita' ? 'Receita' : 'Despesa'), render: l => html`<${Selo} tipo=${l.tipo === 'receita' ? 'ok' : 'cancelado'}>${l.tipo === 'receita' ? 'Receita' : 'Despesa'}<//>` },
          { label: 'Data', txt: l => fData(l.data) },
          { label: 'Categoria', k: 'categoria' },
          { label: 'Descrição', txt: l => l.descricao || '—' },
          { label: 'Cliente', txt: l => l.cliente?.nome || '—' },
          { label: 'Forma de pagamento', k: 'forma_pagamento' },
          { label: 'Valor', txt: l => brl(l.valor) },
          { label: 'Status', txt: l => (l.status === 'pago' ? 'Pago' : 'Pendente'), render: l => html`<${Selo} tipo=${l.status === 'pago' ? 'pago' : 'parcial'}>${l.status === 'pago' ? 'Pago' : 'Pendente'}<//>` },
        ]} />
      ${ed ? html`<${LancModal} ctx=${ctx} inicial=${ed} onClose=${() => setEd(null)} onSalvo=${() => { setEd(null); carregar(); }} />` : ''}
    </div>`;
}

function LancModal({ ctx, inicial, onClose, onSalvo }) {
  const f = useForm(inicial);
  const v = f.v, despesa = v.tipo === 'despesa';
  const salvar = async () => {
    if (!v.data || !(Number(v.valor) > 0)) return toast('Informe a data e o valor.', 'erro');
    if (despesa && !v.categoria) return toast('Escolha a categoria da despesa.', 'erro');
    const base = { tipo: v.tipo, data: v.data, categoria: v.categoria || 'Manual', descricao: v.descricao.trim() || null, valor: Number(v.valor),
      forma_pagamento: v.forma_pagamento, status: despesa ? v.status : 'pago' };
    const ok = await tentar(async () => {
      if (v.id) return q(db.from('lancamentos').update(base).eq('id', v.id));
      const linhas = [{ ...base, empresa_id: ctx.empresa.id }];
      if (despesa && v.rec) for (let n = 1; n < Math.min(Number(v.vezes) || 1, 60); n++) linhas.push({ ...linhas[0], data: REC[v.periodo](n)(v.data) });
      await q(db.from('lancamentos').insert(linhas));
    }, 'Lançamento salvo.');
    if (ok) onSalvo();
  };
  const excluir = async () => {
    if (!confirm('Excluir este lançamento? Essa ação não pode ser desfeita.')) return;
    if (await tentar(() => q(db.from('lancamentos').delete().eq('id', v.id)), 'Lançamento excluído.')) onSalvo();
  };
  return html`
    <${Modal} titulo=${v.id ? 'Editar lançamento' : despesa ? 'Nova despesa' : 'Nova receita'} onClose=${onClose} largura=${520}
      rodape=${html`${v.id && ctx.nivel === 4 ? html`<button class="btn perigo-link" onClick=${excluir}>Excluir</button>` : ''}<span class="espaco"></span>
        <button class="btn sec" onClick=${onClose}>Fechar</button><button class="btn" onClick=${salvar}>${v.id ? 'Atualizar' : 'Cadastrar'}</button>`}>
      <div class="grade2">
        <${Campo} label="Data" req><input type="date" ...${f.txt('data')} /><//>
        <${Campo} label="Valor (R$)" req><input type="number" min="0" step="0.01" ...${f.txt('valor')} placeholder="0,00" /><//>
        ${despesa ? html`
          <${Campo} label="Categoria" req><select ...${f.txt('categoria')} onChange=${e => f.set('categoria', e.target.value)}><option value="">Selecione uma categoria</option>${CAT_DESPESA.map(x => html`<option value=${x}>${x}</option>`)}</select><//>
          <${Campo} label="Status" req><select ...${f.txt('status')} onChange=${e => f.set('status', e.target.value)}><option value="pago">Pago</option><option value="pendente">Pendente</option></select><//>` : ''}
        <${Campo} label="Forma de pagamento" req><select ...${f.txt('forma_pagamento')} onChange=${e => f.set('forma_pagamento', e.target.value)}>${FORMAS.map(x => html`<option value=${x}>${x}</option>`)}</select><//>
      </div>
      <${Campo} label="Descrição"><input ...${f.txt('descricao')} placeholder="Opcional" /><//>
      ${despesa && !v.id ? html`
        <${Chk} label="Definir recorrência" dica="Lança a mesma despesa várias vezes, no intervalo escolhido." ...${f.chk('rec')} />
        ${v.rec ? html`<div class="grade2 recuo">
          <${Campo} label="Quantas vezes"><input type="number" min="2" max="60" ...${f.txt('vezes')} /><//>
          <${Campo} label="A cada"><select ...${f.txt('periodo')} onChange=${e => f.set('periodo', e.target.value)}>
            ${op([['dias', 'Dias'], ['semanas', 'Semanas'], ['quinzenas', 'Quinzenas'], ['meses', 'Meses'], ['anos', 'Anos']])}</select><//>
        </div>` : ''}` : ''}
    <//>`;
}

/* ================= logs ================= */
export function Logs() {
  const [ls, setLs] = useState(null);
  useEffect(() => { tentar(async () => setLs(await q(db.from('logs').select('*').order('id', { ascending: false }).limit(1000)))); }, []);
  return html`
    <div class="pagina">
      <div class="titulo"><h1>Logs de atividades</h1></div>
      <${Lista} linhas=${ls} nomeArquivo="logs" colunas=${[
        { label: 'ID', k: 'id' }, { label: 'Usuário', k: 'usuario' }, { label: 'Ação', k: 'acao' }, { label: 'IP', txt: l => l.ip || '—' },
        { label: 'Data da ação', txt: l => new Date(l.criado_em).toLocaleString('pt-BR') },
      ]} />
    </div>`;
}
