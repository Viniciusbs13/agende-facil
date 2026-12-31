// Agenda de quem criou o link, para o widget do celular. Só leitura. Endereço: /agenda/<código> (ver vercel.json).
// O link é criado, trocado e desligado no painel, em "Widget no celular"; quem confere se ele vale é a função pub_agenda, no banco.
// Link que não vale mais responde com sucesso e ok:false, para o widget conseguir mostrar o aviso em vez de um erro.
const SITE = 'https://agende-facil-phi.vercel.app';
const BANCO = 'https://wgdfdgfxelmjaxhkdpen.supabase.co/rest/v1/rpc/pub_agenda';
const CHAVE_PUBLICA = 'sb_publishable_SwU5fTnYDCL4kXO36UUVqw_D6l6mU48';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const codigo = String(req.query.codigo || '');
  try {
    const exemplo = inventada(codigo, Date.now());
    if (exemplo) return res.status(200).json(comLinks(exemplo));
    const r = await fetch(BANCO, {
      method: 'POST',
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_codigo: codigo }),
    });
    if (!r.ok) throw new Error(`o banco respondeu ${r.status}`);
    res.status(200).json(comLinks(await r.json()));
  } catch (e) {
    res.status(503).json({ aviso: 'A agenda não respondeu agora. O widget tenta de novo sozinho.' }); // sem "ok": falha passageira não é link desligado
  }
};

// Tocar num atendimento abre ele no painel (que pede login). Sem número, abre a agenda.
const comLinks = a => (a.proximos ? { ...a, proximos: a.proximos.map(({ id, ...p }) => ({ ...p, link: id ? `${SITE}/?ag=${id}` : `${SITE}/` })) } : a);

/* ---------- agendas inventadas, sempre em dia, para ver e testar o widget sem usar dados de ninguém ----------
   /agenda/demonstracao: um salão de unhas num dia comum.
   /agenda/teste e /agenda/teste-unhas: a situação mais difícil de desenhar, com um cliente sendo atendido, outro em 40 minutos e serviço comprido.
   No fim do endereço: -equipe (duas pessoas atendendo na mesma hora), -livre (ninguém marcado) ou -desligado (link que não vale mais). */
function inventada(codigo, agora) {
  const m = codigo.match(/^(demonstracao|teste)(-unhas)?(?:-(equipe|livre|desligado))?$/);
  if (!m) return null;
  if (m[3] === 'desligado') return { ok: false, exemplo: true, aviso: 'Este link não vale mais. Crie outro no painel do Agende Fácil, em Widget no celular.' };
  const teste = m[1] === 'teste', a = demonstracao(agora, teste, !teste || !!m[2]);
  if (m[3] === 'livre') return { ...a, proximos: [], dias: {} };
  if (m[3] !== 'equipe') return a;
  return {
    ...a, equipe: true,
    proximos: a.proximos.slice(0, 15).flatMap((p, i) => [p, { ...p, id: `${p.id}-b`, cliente: NOMES[(i * 7 + 5) % NOMES.length], servico: a.proximos[a.proximos.length - 1 - i].servico, profissional: 'Bruna' }]),
    dias: Object.fromEntries(Object.entries(a.dias).map(([d, n]) => [d, n * 2])),
  };
}
const SEMANA = [ // de domingo a sábado: hora, duração em minutos e serviço
  [],
  [['09:00', 60, 'Esmaltação em gel'], ['10:30', 120, 'Alongamento em fibra'], ['14:00', 90, 'Banho de gel'], ['16:00', 60, 'Pé e mão']],
  [['09:30', 90, 'Manutenção em gel'], ['11:30', 60, 'Pé e mão'], ['14:00', 120, 'Alongamento em fibra'], ['16:30', 60, 'Esmaltação em gel'], ['18:00', 45, 'Cutilagem']],
  [['10:00', 90, 'Banho de gel'], ['13:30', 60, 'Pé e mão'], ['15:00', 120, 'Alongamento em fibra + Nail art']],
  [['09:00', 60, 'Esmaltação em gel'], ['10:30', 60, 'Pé e mão'], ['14:00', 90, 'Manutenção em gel'], ['16:00', 90, 'Banho de gel'], ['18:00', 60, 'Esmaltação em gel']],
  [['09:00', 90, 'Banho de gel'], ['11:00', 60, 'Pé e mão'], ['13:30', 90, 'Manutenção em gel'], ['15:30', 60, 'Esmaltação em gel'], ['17:00', 90, 'Blindagem + Nail art'], ['19:00', 45, 'Cutilagem']],
  [['09:00', 60, 'Pé e mão'], ['10:30', 90, 'Banho de gel'], ['13:00', 60, 'Esmaltação em gel']],
];
const GERAL = { 'Esmaltação em gel': 'Atendimento', 'Alongamento em fibra': 'Atendimento completo', 'Banho de gel': 'Primeira visita', 'Pé e mão': 'Retorno', 'Manutenção em gel': 'Manutenção', 'Cutilagem': 'Avaliação', 'Blindagem': 'Sessão', 'Nail art': 'Adicional' }; // para quem não é de unhas
const NOMES = ['Marina D.', 'Bia L.', 'Camila R.', 'Júlia P.', 'Nanda A.', 'Sofia M.', 'Lari T.', 'Helena C.', 'Paula V.', 'Renata S.', 'Duda F.'];
const DIA = 864e5, FUSO = 3 * 36e5, MIN = 6e4; // horário de Brasília
const folga = n => (n * 3 + Math.floor(n / 7) + 2) % 4 === 0; // alguns dias livres no meio da semana, para o calendário não ficar todo cheio

// Os dois primeiros dizem que são exemplo: "Júlia (exemplo)". Assim o widget nunca passa por uma agenda de verdade.
const nome = (t, i) => (i < 2 ? `${t.split(' ')[0]} (exemplo)` : t);

function demonstracao(agora, teste, unhas) {
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + 'Z', local = ms => new Date(ms - FUSO).toISOString();
  const hoje = Math.floor((agora - FUSO) / DIA), data = n => new Date(n * DIA).toISOString().slice(0, 10); // n: número do dia, no horário de Brasília
  const dias = {}, proximos = [], logo = Math.ceil((agora + 38 * MIN) / (5 * MIN)) * 5 * MIN; // logo: daqui a uns 40 minutos, em hora redonda
  const por = (comeca, minutos, servico, quem) => {
    const termina = comeca + minutos * MIN, i = proximos.length;
    if (termina <= agora || i >= 30) return;
    proximos.push({ id: `exemplo-${i + 1}`, data: local(comeca).slice(0, 10), hora: local(comeca).slice(11, 16), ate: local(termina).slice(11, 16), comeca: iso(comeca), termina: iso(termina), cliente: nome(NOMES[quem % NOMES.length], i), servico: unhas ? servico : servico.split(' + ').map(x => GERAL[x]).join(' + '), profissional: 'Ana' });
  };
  if (teste) { por(logo - 70 * MIN, 60, 'Manutenção em gel', 3); por(logo, 90, 'Alongamento em fibra + Nail art + Cutilagem', 0); }
  for (let n = hoje - 38; n <= hoje + 71; n++) {
    const lista = folga(n) ? [] : SEMANA[new Date(n * DIA).getUTCDay()].map(([hora, ...resto]) => [n * DIA + FUSO + (+hora.slice(0, 2) * 60 + +hora.slice(3)) * MIN, ...resto])
      .filter(([comeca, minutos]) => !teste || comeca >= logo + 90 * MIN || comeca + minutos * MIN <= logo - 70 * MIN); // no teste, abre espaço para os dois primeiros
    if (lista.length) dias[data(n)] = lista.length;
    if (n >= hoje) lista.forEach(([comeca, minutos, servico], i) => por(comeca, minutos, servico, n * 5 + i * 3));
  }
  if (teste) proximos.slice(0, 2).forEach(p => { dias[p.data] = (dias[p.data] || 0) + 1; });
  return { ok: true, exemplo: true, empresa: 'Agenda de exemplo', cor: '#f4a4c0', profissional: 'Ana', equipe: false, atualizado_em: iso(agora), proximos, dias };
}
