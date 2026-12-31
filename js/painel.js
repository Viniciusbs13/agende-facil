// Estrutura do painel: entrada, criação da empresa, menu, início e minha conta.
import { html, render, useState, useEffect, useRef, db, q, tentar, toast, copiar, useForm, Campo, APP_NOME, linkPublico, aplicarTema, SeletorRamo, SeletorCor, COR_POR_RAMO,
  brl, fone, fData, hoje, addDias, h5, DIAS_C, dt, haQuanto, NIVEIS, seloStatus, calculoComissao, regraComissao } from './lib.js';
import { Clientes, Categorias, Servicos, Adicionais, Profissionais } from './cadastros.js';
import { Agenda, Agendamentos, AgModal } from './agenda.js';
import { Configuracoes, PaginaAgendamento, Financeiro, Logs } from './gestao.js';
import { RelatorioOperacional, RelatorioFinanceiro } from './relatorios.js';
import { Widget } from './celular.js';

const ERROS_AUTH = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'Email not confirmed': 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  'User already registered': 'Já existe uma conta com esse e-mail. Use “Entrar”.',
};
const erroAuth = e => new Error(ERROS_AUTH[e.message] || (/at least 6/.test(e.message) ? 'A senha deve ter ao menos 6 caracteres.' : e.message));

/* ---------- entrada ---------- */
// Fundo que "respira" e o gatinho que espia por cima do cartão: acompanha o cursor e fecha os olhos na senha.
function Palco({ children }) {
  const gato = useRef(null);
  useEffect(() => {
    const g = gato.current; if (!g) return;
    const mover = e => {
      const r = g.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .6);
      const d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 220) * 3.2;
      g.style.setProperty('--ox', (dx / d * f).toFixed(2) + 'px');
      g.style.setProperty('--oy', (dy / d * f).toFixed(2) + 'px');
    };
    const foco = e => g.classList.toggle('timido', e.type === 'focusin' && e.target.type === 'password');
    const pilha = g.parentElement;
    window.addEventListener('pointermove', mover, { passive: true });
    pilha.addEventListener('focusin', foco); pilha.addEventListener('focusout', foco);
    return () => { window.removeEventListener('pointermove', mover); pilha.removeEventListener('focusin', foco); pilha.removeEventListener('focusout', foco); };
  }, []);
  return html`
    <div class="entrada">
      <div class="fundo-entrada" aria-hidden="true"><i></i></div>
      <div class="pilha-entrada">
        <svg ref=${gato} class="gato" viewBox="0 0 160 96" aria-hidden="true">
          <path class="rabo" d="M132 100 C150 84 152 60 140 44" />
          <g>
            <path class="pelo" d="M40 46 L44 8 L74 30 Z M120 46 L116 8 L86 30 Z" />
            <path class="orelha" d="M47 36 L49 19 L63 30 Z M113 36 L111 19 L97 30 Z" />
            <ellipse class="pelo" cx="80" cy="66" rx="47" ry="38" />
            <circle class="rosado" cx="50" cy="78" r="7" /><circle class="rosado" cx="110" cy="78" r="7" />
            <g class="olhos">
              <g class="olho"><ellipse cx="62" cy="62" rx="7" ry="8.5" /><circle cx="64.5" cy="58.5" r="2.4" /></g>
              <g class="olho"><ellipse cx="98" cy="62" rx="7" ry="8.5" /><circle cx="100.5" cy="58.5" r="2.4" /></g>
            </g>
            <path class="nariz" d="M76.5 73 h7 l-3.5 4 Z" />
            <path class="traco" d="M80 77 q-4 6 -9 3 M80 77 q4 6 9 3 M44 68 l-16 -3 M44 73 l-16 2 M116 68 l16 -3 M116 73 l16 2" />
          </g>
          <g class="patas"><rect x="42" y="86" width="26" height="19" rx="9.5" /><rect x="92" y="86" width="26" height="19" rx="9.5" />
            <path class="traco" d="M51 97 v5 M59 97 v5 M101 97 v5 M109 97 v5" /></g>
        </svg>
        ${children}
      </div>
    </div>`;
}

function Entrar() {
  const [modo, setModo] = useState('entrar');
  const [aviso, setAviso] = useState('');
  const [oc, setOc] = useState(false);
  const f = useForm({ email: '', senha: '' });
  const enviar = async e => {
    e.preventDefault();
    setOc(true); setAviso('');
    await tentar(async () => {
      const email = f.v.email.trim().toLowerCase();
      const volta = location.origin + location.pathname;
      if (modo === 'entrar') {
        const { error } = await db.auth.signInWithPassword({ email, password: f.v.senha });
        if (error) throw erroAuth(error);
      } else if (modo === 'criar') {
        const { data, error } = await db.auth.signUp({ email, password: f.v.senha, options: { emailRedirectTo: volta } });
        if (error) throw erroAuth(error);
        if (!data.session) { setAviso('Conta criada. Enviamos um link de confirmação para o seu e-mail; depois de confirmar, volte aqui e entre.'); setModo('entrar'); }
      } else {
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: volta });
        if (error) throw erroAuth(error);
        setAviso('Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.'); setModo('entrar');
      }
    });
    setOc(false);
  };
  return html`
    <${Palco}>
      <form class="cartao-entrada" onSubmit=${enviar}>
        <div class="marca">${APP_NOME}</div>
        <h1>${modo === 'entrar' ? 'Entrar no painel' : modo === 'criar' ? 'Criar conta' : 'Recuperar senha'}</h1>
        ${aviso ? html`<p class="aviso">${aviso}</p>` : ''}
        <${Campo} label="E-mail"><input type="email" required autocomplete="email" ...${f.txt('email')} /><//>
        ${modo !== 'esqueci' ? html`<${Campo} label="Senha"><input type="password" required minlength="6"
          autocomplete=${modo === 'criar' ? 'new-password' : 'current-password'} ...${f.txt('senha')} /><//>` : ''}
        <button class="btn largo" disabled=${oc}>${oc ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Enviar link'}</button>
        <div class="trocas">
          ${modo !== 'entrar' ? html`<button type="button" class="btn link" onClick=${() => setModo('entrar')}>Já tenho conta</button>` : ''}
          ${modo !== 'criar' ? html`<button type="button" class="btn link" onClick=${() => setModo('criar')}>Criar conta</button>` : ''}
          ${modo === 'entrar' ? html`<button type="button" class="btn link" onClick=${() => setModo('esqueci')}>Esqueci a senha</button>` : ''}
        </div>
      </form>
    <//>`;
}

function NovaSenha({ onFim }) {
  const [s, setS] = useState('');
  const salvar = async e => {
    e.preventDefault();
    if (await tentar(async () => { const { error } = await db.auth.updateUser({ password: s }); if (error) throw erroAuth(error); }, 'Senha alterada.')) onFim();
  };
  return html`<${Palco}><form class="cartao-entrada" onSubmit=${salvar}><div class="marca">${APP_NOME}</div><h1>Criar nova senha</h1>
    <${Campo} label="Nova senha"><input type="password" required minlength="6" value=${s} onInput=${e => setS(e.target.value)} /><//>
    <button class="btn largo">Salvar senha</button></form><//>`;
}

function CriarEmpresa({ onPronto, email }) {
  const f = useForm({ empresa: '', nome: '', telefone: '', ramo: '', cor: '#5b4bff', corEscolhida: false });
  useEffect(() => { aplicarTema(f.v.cor); }, [f.v.cor]);
  // ao escolher o ramo, sugere uma cor que combina, até a pessoa escolher a dela
  const mudarRamo = r => f.setV(o => ({ ...o, ramo: r, cor: !o.corEscolhida && COR_POR_RAMO[r] ? COR_POR_RAMO[r] : o.cor }));
  const [oc, setOc] = useState(false);
  const enviar = async e => {
    e.preventDefault(); setOc(true);
    const ok = await tentar(() => q(db.rpc('criar_empresa', { p_empresa: f.v.empresa, p_nome: f.v.nome, p_telefone: f.v.telefone || null, p_ramo: f.v.ramo || null, p_cor: f.v.cor })));
    setOc(false);
    if (ok) onPronto();
  };
  return html`
    <${Palco}>
      <form class="cartao-entrada" onSubmit=${enviar}>
        <div class="marca">${APP_NOME}</div>
        <h1>Vamos configurar sua empresa</h1>
        <p class="mudo">Conta: ${email}. Se você foi convidado por uma empresa, peça para cadastrarem este mesmo e-mail no seu perfil de profissional e entre novamente.</p>
        <${Campo} label="Nome da empresa" req><input required ...${f.txt('empresa')} /><//>
        <${Campo} label="Seu nome" req><input required ...${f.txt('nome')} /><//>
        <${Campo} label="Telefone / WhatsApp"><input ...${f.tel('telefone')} /><//>
        <${Campo} label="O que a sua empresa faz?"><${SeletorRamo} valor=${f.v.ramo} onChange=${mudarRamo} /><//>
        <${Campo} label="Cor do seu sistema" dica="Vale para o painel e para a página que seus clientes veem. Dá para trocar depois.">
          <${SeletorCor} valor=${f.v.cor} onChange=${c => f.setV(o => ({ ...o, cor: c, corEscolhida: true }))} />
        <//>
        <button class="btn largo" disabled=${oc}>${oc ? 'Criando…' : 'Criar empresa'}</button>
        <div class="trocas"><button type="button" class="btn link" onClick=${() => db.auth.signOut()}>Sair</button></div>
      </form>
    <//>`;
}

/* ---------- início ---------- */
function Var({ atual, anterior }) {
  if (atual == null || anterior == null) return html`<small class="mudo">vs. 7 dias anteriores</small>`;
  const d = anterior ? Math.round(((atual - anterior) / Math.abs(anterior)) * 100) : atual ? 100 : 0;
  return html`<small class=${d > 0 ? 'sobe' : d < 0 ? 'desce' : 'mudo'}>${d > 0 ? '+' : ''}${d}% <span class="mudo">vs. 7 dias anteriores</span></small>`;
}
// Quem não administra vê, em reais, só a própria comissão: nunca o valor cheio dos atendimentos.
async function ganhosDaColaboradora(ctx, h) {
  const porServico = ctx.empresa.config?.modo_comissao === 'servico';
  const [concluidos, eu, servicos] = await Promise.all([
    q(db.from('agendamentos').select('data,valor_total,servicos,profissional_id').eq('profissional_id', ctx.prof.id).eq('status', 'concluido')
      .gte('data', addDias(h, -13)).lte('data', h).limit(5000)),
    q(db.from('profissionais').select('id,comissao').eq('id', ctx.prof.id)),
    porServico ? q(db.from('servicos').select('id,comissao')) : [],
  ]);
  const prof = eu[0] || ctx.prof;
  const comissao = calculoComissao(ctx.empresa, [prof], servicos);
  const periodo = (de, ate) => {
    const lista = concluidos.filter(a => a.data >= de && a.data <= ate);
    const total = lista.reduce((t, a) => t + comissao(a), 0);
    return { comissao: total, comissao_media: lista.length ? total / lista.length : null };
  };
  return { atual: periodo(addDias(h, -6), h), ant: periodo(addDias(h, -13), addDias(h, -7)), regra: regraComissao(ctx.empresa, prof) };
}
function Inicio({ ctx }) {
  const [d, setD] = useState(null);
  const colab = ctx.nivel < 3;
  const carregar = () => tentar(async () => {
    const h = hoje();
    const [prox, atual, ant, nServ, nAg, ganhos] = await Promise.all([
      q(db.from('agendamentos').select('id,data,hora_inicio,servicos,status,cliente:clientes(nome),profissional:profissionais(nome)')
        .eq('status', 'agendado').gte('data', h).order('data').order('hora_inicio').limit(6)),
      q(db.rpc('estatisticas', { p_inicio: addDias(h, -6), p_fim: h })),
      q(db.rpc('estatisticas', { p_inicio: addDias(h, -13), p_fim: addDias(h, -7) })),
      q(db.from('servicos').select('id', { count: 'exact', head: true }).then(r => ({ data: r.count, error: r.error }))),
      q(db.from('agendamentos').select('id', { count: 'exact', head: true }).then(r => ({ data: r.count, error: r.error }))),
      colab ? ganhosDaColaboradora(ctx, h) : null,
    ]);
    setD(ganhos ? { prox, atual: { ...atual, ...ganhos.atual }, ant: { ...ant, ...ganhos.ant }, nServ, nAg, regra: ganhos.regra } : { prox, atual, ant, nServ, nAg });
  });
  useEffect(() => { carregar(); const f = () => carregar(); window.addEventListener('ag-mudou', f); return () => window.removeEventListener('ag-mudou', f); }, []);
  const e = ctx.empresa;
  const link = linkPublico(e.slug);
  const passos = d && [
    ['Adicionar dados básicos da empresa', !!e.telefone, '#/configuracoes'],
    ['Adicionar um profissional', true, '#/profissionais'],
    ['Adicionar um serviço', d.nServ > 0, '#/servicos'],
    ['Conferir horário de funcionamento', true, '#/configuracoes'],
    ['Personalizar sua página de agendamento', !!(e.logo_url || e.capa_url), '#/pagina'],
    ['Criar seu primeiro agendamento', d.nAg > 0, '#/agenda'],
  ];
  const feitos = passos ? passos.filter(p => p[1]).length : 0;
  const m = (k, rot, fmt = x => x) => html`
    <div class="cartao"><span>${rot}</span><b>${d.atual[k] == null ? '—' : fmt(d.atual[k])}</b><${Var} atual=${d.atual[k]} anterior=${d.ant[k]} /></div>`;
  return html`
    <div class="pagina">
      <div class="titulo"><div><h1>Olá, ${ctx.prof.nome.split(' ')[0]}</h1><p class="mudo">Você faz parte da empresa ${e.nome}.</p></div></div>
      ${!d ? html`<p class="mudo">Carregando…</p>` : html`
        ${ctx.nivel === 4 && feitos < passos.length ? html`
          <section class="bloco">
            <h2>Configure sua conta</h2>
            <div class="progresso"><i style=${`width:${(feitos / passos.length) * 100}%`}></i></div>
            <p class="mudo peq">${feitos} de ${passos.length} etapas concluídas</p>
            <ul class="passos">${passos.map(([t, ok, href]) => html`<li class=${ok ? 'ok' : ''}><a href=${href}>${ok ? '✓' : '○'} ${t}</a></li>`)}</ul>
          </section>` : ''}
        <div class="duas">
          <section class="bloco">
            <h2>Acesso rápido</h2>
            <div class="rapido">
              ${ctx.nivel >= 2 ? html`<button class="btn" onClick=${() => ctx.abrirAg({})}>+ Novo agendamento</button>` : ''}
              <a class="btn sec" href="#/agenda">Agenda</a>
              <a class="btn sec" href="#/agendamentos">Todos os agendamentos</a>
            </div>
            <h2>Link de agendamento</h2>
            <p class="mudo peq">Compartilhe este link com seus clientes para agendarem online.</p>
            <div class="linha"><input readonly value=${link} onFocus=${ev => ev.target.select()} />
              <button class="btn sec" onClick=${() => copiar(link, 'Link copiado!')}>Copiar</button>
              <a class="btn sec" href=${link} target="_blank">Abrir</a></div>
          </section>
          <section class="bloco">
            <h2>Próximos agendamentos</h2>
            ${d.prox.length === 0 ? html`<p class="mudo">Nenhum agendamento futuro.</p>` : html`
              <ul class="proximos">${d.prox.map(a => html`
                <li onClick=${() => ctx.abrirAg({ id: a.id })}>
                  <span class="quando"><b>${a.data.slice(8)}/${a.data.slice(5, 7)}</b>${DIAS_C[dt(a.data).getDay()]} ${h5(a.hora_inicio)}</span>
                  <span><b>${a.cliente?.nome}</b><br /><small class="mudo">${a.servicos.map(s => s.nome).join(', ')} · ${a.profissional?.nome}</small></span>
                </li>`)}</ul>`}
          </section>
        </div>
        <section class="bloco">
          <h2>Estatísticas <small class="mudo">últimos 7 dias</small></h2>
          <div class="cartoes">
            ${colab ? html`${m('comissao', 'Sua comissão', brl)}${m('comissao_media', 'Média por atendimento', brl)}` : ''}
            ${m('agendamentos', 'Agendamentos')}${m('concluidos', 'Concluídos')}${m('cancelados', 'Cancelados')}${m('ausentes', 'Ausentes')}
            ${m('ocupacao', 'Taxa de ocupação', x => x + '%')}${m('cancelamento', 'Taxa de cancelamento', x => x + '%')}${m('retorno', 'Taxa de retorno', x => x + '%')}
            ${colab ? '' : html`${m('valor_concluidos', 'Agendamentos concluídos', brl)}${m('recebido', 'Pagamentos recebidos', brl)}${m('ticket_medio', 'Ticket médio', brl)}`}
          </div>
          ${colab ? html`<p class="mudo peq nota-comissao">${d.regra} Para ver outro período, abra o <a href="#/relatorio-operacional">Relatório operacional</a>.</p>` : ''}
        </section>`}
    </div>`;
}

/* ---------- minha conta ---------- */
function Conta({ ctx }) {
  const f = useForm({ nome: ctx.prof.nome, telefone: ctx.prof.telefone || '', cpf: ctx.prof.cpf || '', senha: '' });
  const salvar = async () => {
    if (await tentar(() => q(db.rpc('minha_conta_salvar', { p_nome: f.v.nome, p_telefone: f.v.telefone, p_cpf: f.v.cpf })), 'Dados salvos.')) ctx.recarregar();
  };
  const trocarSenha = () => tentar(async () => {
    if (f.v.senha.length < 6) throw new Error('A senha deve ter ao menos 6 caracteres.');
    const { error } = await db.auth.updateUser({ password: f.v.senha });
    if (error) throw erroAuth(error);
    f.set('senha', '');
  }, 'Senha alterada.');
  return html`
    <div class="pagina estreita">
      <div class="titulo"><h1>Minha conta</h1></div>
      <section class="bloco">
        <h2>Dados básicos</h2>
        <${Campo} label="Nome"><input ...${f.txt('nome')} /><//>
        <div class="grade2">
          <${Campo} label="Telefone"><input ...${f.tel('telefone')} /><//>
          <${Campo} label="CPF"><input ...${f.txt('cpf')} /><//>
        </div>
        <button class="btn" onClick=${salvar}>Salvar</button>
      </section>
      <section class="bloco">
        <h2>Dados de acesso</h2>
        <${Campo} label="E-mail"><input disabled value=${ctx.email} /><//>
        <${Campo} label="Nova senha"><input type="password" autocomplete="new-password" ...${f.txt('senha')} placeholder="Mínimo de 6 caracteres" /><//>
        <button class="btn sec" onClick=${trocarSenha}>Alterar senha</button>
        <p class="mudo peq">Nível de acesso: ${NIVEIS[ctx.nivel]}</p>
      </section>
      <button class="btn sec" onClick=${() => db.auth.signOut()}>Sair da conta</button>
    </div>`;
}

/* ---------- avisos (sino): agendamento novo, cancelado, remarcado, pagamento ---------- */
function bip() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)();
    const o = a.createOscillator(), g = a.createGain();
    o.connect(g); g.connect(a.destination);
    o.frequency.value = 880; g.gain.setValueAtTime(0.08, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.35);
    o.start(); o.stop(a.currentTime + 0.36);
  } catch { /* som é opcional */ }
}
function Sino({ ctx }) {
  const [ls, setLs] = useState([]);
  const [aberto, setAberto] = useState(false);
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'sem' : Notification.permission);
  const vistos = useRef(null);
  const carregar = async avisar => {
    const { data } = await db.from('notificacoes').select('*').order('id', { ascending: false }).limit(30);
    if (!data) return;
    if (avisar && vistos.current) {
      const novas = data.filter(n => !vistos.current.has(n.id)).reverse();
      novas.forEach(n => {
        toast(`${n.titulo}: ${n.texto}`, n.tipo === 'cancelado' ? 'aviso' : 'ok');
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && (document.hidden || !document.hasFocus())) {
          try { new Notification(n.titulo, { body: n.texto, tag: `aviso-${n.id}` }); } catch { /* alguns navegadores só permitem pelo aplicativo instalado */ }
        }
      });
      if (novas.length) { bip(); window.dispatchEvent(new Event('ag-mudou')); }
    }
    vistos.current = new Set(data.map(n => n.id));
    setLs(data);
  };
  useEffect(() => {
    carregar(false);
    const t = setInterval(() => carregar(true), 40000);
    const canal = db.channel(`avisos-${ctx.empresa.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificacoes', filter: `empresa_id=eq.${ctx.empresa.id}` }, () => carregar(true))
      .subscribe();
    const foco = () => carregar(true);
    window.addEventListener('focus', foco);
    return () => { clearInterval(t); db.removeChannel(canal); window.removeEventListener('focus', foco); };
  }, []);
  const novas = ls.filter(n => !n.lida).length;
  useEffect(() => { document.title = `${novas ? `(${novas}) ` : ''}${APP_NOME} — painel`; }, [novas]);
  const marcar = async ids => {
    if (!ids.length) return;
    setLs(l => l.map(n => (ids.includes(n.id) ? { ...n, lida: true } : n)));
    await db.from('notificacoes').update({ lida: true }).in('id', ids);
  };
  const abrir = n => { marcar([n.id]); setAberto(false); if (n.agendamento_id) ctx.abrirAg({ id: n.agendamento_id }); };
  const pedir = async () => setPerm(await Notification.requestPermission());
  return html`
    <div class="sino">
      <button class="sino-btn ${novas ? 'tem' : ''}" onClick=${() => setAberto(!aberto)} aria-label=${novas ? `Avisos: ${novas} não lidos` : 'Avisos'} aria-expanded=${aberto}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
        ${novas ? html`<b>${novas > 9 ? '9+' : novas}</b>` : ''}
      </button>
      ${aberto ? html`
        <div class="sino-veu" onClick=${() => setAberto(false)}></div>
        <div class="sino-lista" role="dialog" aria-label="Avisos">
          <div class="sino-topo"><b>Avisos</b>${novas ? html`<button class="btn link peq" onClick=${() => marcar(ls.filter(n => !n.lida).map(n => n.id))}>Marcar todos como lidos</button>` : ''}</div>
          ${ls.length === 0 ? html`<p class="mudo sino-vazio">Nenhum aviso ainda. Quando um cliente agendar pelo link, aparece aqui.</p>` : ''}
          <div class="sino-itens">${ls.map(n => html`
            <button class="sino-item ${n.lida ? '' : 'novo'} ${n.tipo}" onClick=${() => abrir(n)}>
              <i></i><span><b>${n.titulo}</b><small>${n.texto}</small><small class="mudo">${haQuanto(n.criado_em)}</small></span>
            </button>`)}</div>
          <div class="sino-pe">
            ${perm === 'default' ? html`<button class="btn sec peq" onClick=${pedir}>Ativar avisos do navegador</button>`
              : perm === 'granted' ? html`<small class="mudo">Avisos do navegador ativados: você é avisado mesmo com o painel em outra aba.</small>`
              : perm === 'denied' ? html`<small class="mudo">Os avisos do navegador estão bloqueados. Libere nas permissões do site para recebê-los.</small>` : ''}
          </div>
        </div>` : ''}
    </div>`;
}

/* ---------- menu e rotas ---------- */
const MENU = [
  [null, [['inicio', 'Início', 1, Inicio], ['agenda', 'Agenda', 1, Agenda], ['agendamentos', 'Agendamentos', 1, Agendamentos]]],
  ['Cadastros', [['clientes', 'Clientes', 3, Clientes], ['servicos', 'Serviços', 4, Servicos], ['categorias', 'Categorias', 4, Categorias],
    ['adicionais', 'Adicionais', 4, Adicionais], ['profissionais', 'Profissionais', 4, Profissionais]]],
  ['Gestão', [['financeiro', 'Financeiro', 3, Financeiro], ['relatorio-operacional', 'Relatório operacional', 1, RelatorioOperacional],
    ['relatorio-financeiro', 'Relatório financeiro', 3, RelatorioFinanceiro], ['logs', 'Logs', 4, Logs], ['pagina', 'Página de agendamento', 4, PaginaAgendamento], ['configuracoes', 'Configurações', 4, Configuracoes]]],
  ['Conta', [['conta', 'Minha conta', 1, Conta], ['widget', 'Widget no celular', 1, Widget]]],
];
const lerRota = () => location.hash.replace(/^#\/?/, '') || 'inicio';

function App() {
  const [sessao, setSessao] = useState(undefined);
  const [eu, setEu] = useState(undefined);
  const [rota, setRota] = useState(lerRota());
  const [ag, setAg] = useState(null);
  const [menu, setMenu] = useState(false);
  const [recuperar, setRecuperar] = useState(false);
  const [modo, setModo] = useState(document.documentElement.dataset.modo === 'escuro' ? 'escuro' : 'claro');
  const trocarModo = () => {
    const m = modo === 'escuro' ? 'claro' : 'escuro';
    document.documentElement.dataset.modo = m; setModo(m);
    try { localStorage.setItem('af-modo', m); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
  };

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data: { subscription } } = db.auth.onAuthStateChange((ev, s) => { setSessao(s); if (ev === 'PASSWORD_RECOVERY') setRecuperar(true); });
    const f = () => { setRota(lerRota()); setMenu(false); };
    window.addEventListener('hashchange', f);
    return () => { subscription.unsubscribe(); window.removeEventListener('hashchange', f); };
  }, []);
  const recarregar = async () => { const d = await tentar(() => q(db.rpc('minha_sessao'))); setEu(d || null); };
  const uid = sessao?.user?.id;
  useEffect(() => { if (uid) recarregar(); else setEu(undefined); }, [uid]);
  const corEmpresa = eu && eu.empresa ? eu.empresa.cor_tema : null;
  useEffect(() => { aplicarTema(corEmpresa); }, [corEmpresa]);
  // Toque num cliente do widget do celular: o endereço /?ag=123 abre aquele atendimento, mesmo que a pessoa precise entrar antes.
  const profId = eu && eu.profissional ? eu.profissional.id : null;
  useEffect(() => {
    const u = new URL(location.href), id = u.searchParams.get('ag');
    if (!profId || id === null) return;
    u.searchParams.delete('ag'); history.replaceState(null, '', u);
    if (!/^\d{1,15}$/.test(id)) return;
    db.from('agendamentos').select('id').eq('id', id).maybeSingle().then(({ data }) => (data ? setAg({ id: data.id }) : toast('Esse atendimento não está mais na sua agenda.', 'aviso')));
  }, [profId]);

  if (sessao === undefined) return html`<div class="entrada"><p class="mudo">Carregando…</p></div>`;
  if (recuperar) return html`<${NovaSenha} onFim=${() => setRecuperar(false)} />`;
  if (!sessao) return html`<${Entrar} />`;
  if (eu === undefined) return html`<div class="entrada"><p class="mudo">Carregando…</p></div>`;
  if (!eu || !eu.profissional) return html`<${CriarEmpresa} email=${sessao.user.email} onPronto=${recarregar} />`;

  const ctx = { prof: eu.profissional, empresa: eu.empresa, nivel: eu.profissional.nivel_acesso, email: sessao.user.email, recarregar, abrirAg: p => setAg(p) };
  const itens = MENU.flatMap(g => g[1]);
  const atual = itens.find(i => i[0] === rota && ctx.nivel >= i[2]) || itens[0];
  const Pagina = atual[3];
  const link = linkPublico(ctx.empresa.slug);
  return html`
    <div class="app ${menu ? 'menu-aberto' : ''}">
      <aside class="lateral">
        <a class="marca" href="#/inicio">${APP_NOME}</a>
        <nav>
          ${MENU.map(([grupo, its]) => {
            const vis = its.filter(i => ctx.nivel >= i[2]);
            if (!vis.length) return '';
            return html`${grupo ? html`<span class="grupo">${grupo}</span>` : ''}
              ${vis.map(i => html`<a href=${'#/' + i[0]} class=${i[0] === atual[0] ? 'on' : ''}>${i[1]}</a>`)}`;
          })}
        </nav>
        <button class="btn sec peq" onClick=${() => copiar(link, 'Link de agendamento copiado!')}>Copiar link de agendamento</button>
      </aside>
      <div class="veu" onClick=${() => setMenu(false)}></div>
      <main>
        <header class="topo">
          <button class="btn sec peq so-celular" onClick=${() => setMenu(!menu)} aria-label="Menu">☰</button>
          <b class="empresa">${ctx.empresa.nome}</b>
          <span class="espaco"></span>
          ${ctx.nivel >= 2 ? html`<button class="btn peq" onClick=${() => setAg({})}>+ Novo agendamento</button>` : ''}
          <button class="modo-btn" onClick=${trocarModo} aria-label=${modo === 'escuro' ? 'Usar modo claro' : 'Usar modo escuro'} title=${modo === 'escuro' ? 'Modo claro' : 'Modo escuro'}>
            ${modo === 'escuro'
              ? html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>`
              : html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>`}
          </button>
          <${Sino} ctx=${ctx} />
          <a class="usuario" href="#/conta">${ctx.prof.nome.split(' ')[0]}</a>
        </header>
        <${Pagina} ctx=${ctx} key=${atual[0]} />
      </main>
      ${ag ? html`<${AgModal} ctx=${ctx} pref=${ag} onClose=${() => setAg(null)}
        onSalvo=${() => { setAg(null); window.dispatchEvent(new Event('ag-mudou')); }} />` : ''}
    </div>`;
}

document.title = `${APP_NOME} — painel`;
render(html`<${App} />`, document.getElementById('raiz'));
