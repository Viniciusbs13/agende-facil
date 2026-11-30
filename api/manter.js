// Visita diária ao servidor de dados para ele não pausar por falta de uso.
module.exports = async (req, res) => {
  try {
    const r = await fetch('https://wgdfdgfxelmjaxhkdpen.supabase.co/rest/v1/empresas?select=id&limit=1', {
      headers: { apikey: 'sb_publishable_SwU5fTnYDCL4kXO36UUVqw_D6l6mU48' },
    });
    res.status(200).json({ ok: r.ok, status: r.status, quando: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false, erro: String(e) });
  }
};
