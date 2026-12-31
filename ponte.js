// liga o jogo ao Supabase. Sem config preenchida, o jogo funciona só no aparelho.
(() => {
  let pronto;
  const ligar = () => pronto ||= (async () => {
    if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) return null;
    const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) { console.warn(r.error.message); return null; }
      session = r.data.session;
    }
    return { sb, uid: session.user.id };
  })().catch(() => null);

  const ok = r => { if (r.error) throw r.error; return r.data; };

  function banco({ sb }) {
    const tabela = () => sb.from('docs');
    const collection = colecao => {
      const get = async () => ({
        docs: ok(await tabela().select('id,data').eq('colecao', colecao)).map(l => ({ id: l.id, data: () => l.data }))
      });
      return {
        get,
        onSnapshot(ver, falha) {
          const buscar = () => get().then(ver, falha);
          buscar();
          const t = setInterval(buscar, 20000);
          return () => clearInterval(t);
        }
      };
    };
    const doc = caminho => {
      const [colecao, id] = caminho.split('/');
      return {
        async get() {
          const l = ok(await tabela().select('data').eq('colecao', colecao).eq('id', id).maybeSingle());
          return { exists: !!l, data: () => l?.data };
        },
        async set(data) { ok(await tabela().upsert({ colecao, id, data })); },
        async delete() { ok(await tabela().delete().eq('colecao', colecao).eq('id', id)); }
      };
    };
    return { collection, doc };
  }

  window.claude = {
    async use(nome) {
      const c = await ligar();
      if (!c) return null;
      if (nome === 'user') return { isOwner: async () => false, id: async () => c.uid };
      if (nome === 'db') return banco(c);
      return null;
    }
  };
})();
