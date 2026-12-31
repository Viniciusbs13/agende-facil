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
    if (codigo === 'demonstracao') return res.status(200).json(comLinks(demonstracao(Date.now())));
    const r = await fetch(BANCO, {
      method: 'POST',
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_codigo: codigo }),
    });
    if (!r.ok) throw new Error(`o banco respondeu ${r.status}`);
    res.status(200).json(comLinks(await r.json()));
  } catch (e) {
    res.status(503).json({ ok: false, aviso: 'A agenda não respondeu agora. O widget tenta de novo sozinho.' });
  }
};

// Tocar num atendimento abre ele no painel (que pede login). Sem número, abre a agenda.
const comLinks = a => (a.proximos ? { ...a, proximos: a.proximos.map(({ id, ...p }) => ({ ...p, link: id ? `${SITE}/?ag=${id}` : `${SITE}/` })) } : a);

/* ---------- demonstração: agenda inventada, sempre em dia, para ver o widget sem usar dados de ninguém ---------- */
const SEMANA = [ // de domingo a sábado: hora, duração em minutos e serviço
  [],
  [['09:00', 60, 'Esmaltação em gel'], ['10:30', 120, 'Alongamento em fibra'], ['14:00', 90, 'Banho de gel'], ['16:00', 60, 'Pé e mão']],
  [['09:30', 90, 'Manutenção em gel'], ['11:30', 60, 'Pé e mão'], ['14:00', 120, 'Alongamento em fibra'], ['16:30', 60, 'Esmaltação em gel'], ['18:00', 45, 'Cutilagem']],
  [['10:00', 90, 'Banho de gel'], ['13:30', 60, 'Pé e mão'], ['15:00', 120, 'Alongamento em fibra + Nail art']],
  [['09:00', 60, 'Esmaltação em gel'], ['10:30', 60, 'Pé e mão'], ['14:00', 90, 'Manutenção em gel'], ['16:00', 90, 'Banho de gel'], ['18:00', 60, 'Esmaltação em gel']],
  [['09:00', 90, 'Banho de gel'], ['11:00', 60, 'Pé e mão'], ['13:30', 90, 'Manutenção em gel'], ['15:30', 60, 'Esmaltação em gel'], ['17:00', 90, 'Blindagem + Nail art'], ['19:00', 45, 'Cutilagem']],
  [['09:00', 60, 'Pé e mão'], ['10:30', 90, 'Banho de gel'], ['13:00', 60, 'Esmaltação em gel']],
];
const NOMES = ['Marina D.', 'Bia L.', 'Camila R.', 'Júlia P.', 'Nanda A.', 'Sofia M.', 'Lari T.', 'Helena C.', 'Paula V.', 'Renata S.', 'Duda F.'];
const DIA = 864e5, FUSO = 3 * 36e5; // horário de Brasília

// Os dois primeiros dizem que são exemplo: "Júlia (exemplo)". Assim o widget nunca passa por uma agenda de verdade.
const nome = (t, i) => (i < 2 ? `${t.split(' ')[0]} (exemplo)` : t);

function demonstracao(agora) {
  const hoje = Math.floor((agora - FUSO) / DIA); // número do dia, no horário de Brasília
  const data = n => new Date(n * DIA).toISOString().slice(0, 10);
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + 'Z';
  const dias = {}, proximos = [];
  for (let n = hoje - 38; n <= hoje + 71; n++) {
    const lista = SEMANA[new Date(n * DIA).getUTCDay()];
    if (lista.length) dias[data(n)] = lista.length;
    if (n < hoje || proximos.length >= 30) continue;
    lista.forEach(([hora, minutos, servico], i) => {
      const [h, m] = hora.split(':').map(Number);
      const comeca = n * DIA + FUSO + (h * 60 + m) * 6e4, termina = comeca + minutos * 6e4;
      if (termina > agora && proximos.length < 30) {
        proximos.push({ data: data(n), hora, ate: new Date(termina - FUSO).toISOString().slice(11, 16), comeca: iso(comeca), termina: iso(termina), cliente: nome(NOMES[(n * 5 + i * 3) % NOMES.length], proximos.length), servico, profissional: 'Ana' });
      }
    });
  }
  return { ok: true, exemplo: true, empresa: 'Agenda de exemplo', cor: '#f4a4c0', profissional: 'Ana', equipe: false, atualizado_em: iso(agora), proximos, dias };
}
