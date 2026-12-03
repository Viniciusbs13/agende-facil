// Controle da plataforma: página só do dono, fora do painel das empresas.
import { html, render, useState, useEffect, db, q, tentar, useForm, Campo, Modal, Lista, Selo, APP_NOME, fone, digitos, linkPublico } from './lib.js';

const DIA = 86400000;
const quando = s => (s ? new Date(s).toLocaleDateString('pt-BR') : '—');
const quandoHora = s => (s ? new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const dentro = (s, dias) => !!s && Date.now() - new Date(s).getTime() <= dias * DIA;
const SITUACAO = { ativa: ['ok', 'Em uso'], parada: ['ausente', 'Parada'], nova: ['agendado', 'Só cadastrou'] };
const situacao = e => (e.agendamentos_30d > 0 ? 'ativa' : e.agendamentos > 0 ? 'parada' : 'nova');

function Entrar() {
  const f = useForm({ email: '', senha: '' });
  const [oc, setOc] = useState(false);
  const enviar = async ev => {
    ev.preventDefault();
    setOc(true);
    await tentar(async () => {
      const { error } = await db.auth.signInWithPassword({ email: f.v.email.trim().toLowerCase(), password: f.v.senha });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
    });
    setOc(false);
  };
  return html`
    <div class="entrada adm-entrada">
      <form class="cartao-entrada" onSubmit=${enviar}>
        <div class="marca">${APP_NOME}</div>
        <h1>Controle da plataforma</h1>
        <p class="mudo">Área restrita ao dono do ${APP_NOME}. Entre com a sua conta.</p>
        <${Campo} label="E-mail"><input type="email" required autocomplete="email" ...${f.txt('email')} /><//>
        <${Campo} label="Senha"><input type="password" required autocomplete="current-password" ...${f.txt('senha')} /><//>
        <button class="btn largo" disabled=${oc}>${oc ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>`;
}

function Detalhe({ e, onClose }) {
  const [tipo, rotulo] = SITUACAO[situacao(e)];
  const linha = (t, v) => html`<div><span class="mudo">${t}</span><b>${v || '—'}</b></div>`;
  const tel = digitos(e.telefone);
  return html`
    <${Modal} titulo=${e.nome} onClose=${onClose} rodape=${html`
      ${tel ? html`<a class="btn sec" target="_blank" rel="noopener" href=${`https://wa.me/55${tel}`}>Chamar no WhatsApp</a>` : ''}
      <a class="btn" target="_blank" rel="noopener" href=${linkPublico(e.slug)}>Abrir página de agendamento</a>`}>
      <p><${Selo} tipo=${tipo}>${rotulo}<//> ${e.pagina_ativa ? '' : html`<${Selo} tipo="nao">Página desativada<//>`}</p>
      <div class="adm-ficha">
        ${linha('Responsável', e.dono)}
        ${linha('E-mail', html`${e.email || '—'}${e.email && !e.email_confirmado ? html` <span class="mudo peq">(não confirmado)</span>` : ''}`)}
        ${linha('Telefone', fone(e.telefone))}
        ${linha('Ramo', e.ramo)}
        ${linha('Cidade', [e.cidade, e.estado].filter(Boolean).join(' / '))}
        ${linha('Cadastrou em', quandoHora(e.criado_em))}
        ${linha('Último acesso', quandoHora(e.ultimo_acesso))}
        ${linha('Último agendamento recebido', quandoHora(e.ultimo_agendamento))}
      </div>
      <div class="cartoes adm-nums">
        <div class="cartao"><span>Profissionais</span><b>${e.profissionais}</b></div>
        <div class="cartao"><span>Serviços</span><b>${e.servicos}</b></div>
        <div class="cartao"><span>Clientes</span><b>${e.clientes}</b></div>
        <div class="cartao"><span>Agendamentos</span><b>${e.agendamentos}</b></div>
        <div class="cartao"><span>Nos últimos 30 dias</span><b>${e.agendamentos_30d}</b></div>
      </div>
    <//>`;
}

function Painel({ email }) {
  const [es, setEs] = useState(null);
  const [filtro, setFiltro] = useState('');
  const [aberta, setAberta] = useState(null);
  const carregar = () => tentar(async () => setEs(await q(db.rpc('adm_empresas'))));
  useEffect(() => { carregar(); }, []);
  const l = es || [];
  const vistas = filtro ? l.filter(e => situacao(e) === filtro) : l;
  const soma = k => l.reduce((t, e) => t + (e[k] || 0), 0);
  return html`
    <div class="adm">
      <header class="topo">
        <div class="marca">${APP_NOME}</div>
        <span class="empresa">Controle da plataforma</span>
        <span style="margin-left:auto" class="mudo peq adm-email">${email}</span>
        <button class="btn sec peq" onClick=${() => db.auth.signOut()}>Sair</button>
      </header>
      <div class="pagina larga">
        <div class="titulo">
          <div><h1>Empresas cadastradas</h1><p class="mudo">Todos os empresários que criaram conta no ${APP_NOME}.</p></div>
          <button class="btn sec" onClick=${carregar}>Atualizar</button>
        </div>
        <div class="cartoes">
          <div class="cartao"><span>Empresas cadastradas</span><b>${es ? l.length : '…'}</b></div>
          <div class="cartao"><span>Novas nos últimos 7 dias</span><b>${l.filter(e => dentro(e.criado_em, 7)).length}</b></div>
          <div class="cartao"><span>Novas nos últimos 30 dias</span><b>${l.filter(e => dentro(e.criado_em, 30)).length}</b></div>
          <div class="cartao"><span>Em uso (agendaram em 30 dias)</span><b>${l.filter(e => situacao(e) === 'ativa').length}</b></div>
          <div class="cartao"><span>Agendamentos em 30 dias</span><b>${soma('agendamentos_30d')}</b></div>
          <div class="cartao"><span>Agendamentos no total</span><b>${soma('agendamentos')}</b></div>
        </div>
        <${Lista} linhas=${es && vistas} onLinha=${setAberta} nomeArquivo="empresas-cadastradas" vazio="Nenhuma empresa encontrada."
          filtros=${html`
            <select value=${filtro} onChange=${e => setFiltro(e.target.value)}>
              <option value="">Todas as situações</option>
              <option value="ativa">Em uso</option><option value="parada">Paradas</option><option value="nova">Só cadastraram</option>
            </select>`}
          colunas=${[
            { label: 'Empresa', k: 'nome', render: e => html`<b>${e.nome}</b><br /><span class="mudo peq">${e.ramo || 'Sem ramo'}</span>` },
            { label: 'Responsável', txt: e => e.dono || '—' },
            { label: 'E-mail', txt: e => e.email || '—' },
            { label: 'Telefone', txt: e => fone(e.telefone) || '—' },
            { label: 'Cadastrou em', txt: e => quando(e.criado_em) },
            { label: 'Último acesso', txt: e => quando(e.ultimo_acesso) },
            { label: 'Clientes', k: 'clientes' },
            { label: 'Agendamentos', k: 'agendamentos' },
            { label: 'Em 30 dias', k: 'agendamentos_30d' },
            { label: 'Situação', txt: e => SITUACAO[situacao(e)][1], render: e => html`<${Selo} tipo=${SITUACAO[situacao(e)][0]}>${SITUACAO[situacao(e)][1]}<//>` },
          ]} />
      </div>
      ${aberta ? html`<${Detalhe} e=${aberta} onClose=${() => setAberta(null)} />` : ''}
    </div>`;
}

function App() {
  const [sessao, setSessao] = useState(undefined);
  const [dono, setDono] = useState(null);
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const uid = sessao?.user?.id;
  useEffect(() => {
    setDono(null);
    if (uid) db.rpc('adm_sou').then(({ data }) => setDono(data === true));
  }, [uid]);
  if (sessao === undefined || (sessao && dono === null)) return html`<p class="mudo centro" style="padding:60px">Carregando…</p>`;
  if (!sessao) return html`<${Entrar} />`;
  if (!dono) return html`
    <div class="entrada adm-entrada"><div class="cartao-entrada">
      <div class="marca">${APP_NOME}</div>
      <h1>Sem acesso</h1>
      <p>A conta ${sessao.user.email} não é a do dono da plataforma.</p>
      <p><a class="btn sec" href="./">Ir para o painel da empresa</a> <button class="btn link" onClick=${() => db.auth.signOut()}>Sair</button></p>
    </div></div>`;
  return html`<${Painel} email=${sessao.user.email} />`;
}

render(html`<${App} />`, document.getElementById('raiz'));
