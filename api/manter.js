// Visita diária ao servidor de dados para ele não pausar por falta de uso.
// Faz o mesmo pedido público que a página de agendamento faz ao abrir: não precisa de login e não grava nada.
// O endereço 'visita-diaria' não é de nenhuma empresa; o servidor consulta o banco e responde vazio, com sucesso.
module.exports = async (req, res) => {
  try {
    const r = await fetch('https://wgdfdgfxelmjaxhkdpen.supabase.co/rest/v1/rpc/pub_empresa', {
      method: 'POST',
      headers: { apikey: 'sb_publishable_SwU5fTnYDCL4kXO36UUVqw_D6l6mU48', 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: 'visita-diaria' }),
    });
    res.status(200).json({ ok: r.ok, status: r.status, quando: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false, erro: String(e) });
  }
};
