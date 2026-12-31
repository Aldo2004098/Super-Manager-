// liga o jogo ao Supabase. Sem config preenchida, o jogo funciona só no aparelho.
(() => {
  const temConfig = SUPABASE_URL && SUPABASE_KEY && window.supabase;
  const sb = temConfig ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } }) : null;

  // Tela de entrada: só aparece quando o login do Google está ligado no Supabase.
  function telaDeLogin() {
    const fundo = document.createElement('div');
    fundo.id = 'login';
    fundo.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:#0e1a14;color:#f2f5f3;font:16px system-ui,sans-serif';
    fundo.innerHTML = '<div style="width:100%;max-width:340px;text-align:center">'
      + '<h1 style="margin:0 0 8px;font-size:30px">Super Manager</h1>'
      + '<p style="margin:0 0 28px;opacity:.8">Entre para assumir o seu time e disputar o ranking.</p>'
      + '<button type="button" style="width:100%;padding:14px;border:0;border-radius:8px;background:#fff;color:#222;font:600 16px system-ui,sans-serif">Entrar com o Google</button>'
      + '<p role="status" style="min-height:1.4em;margin:16px 0 0;font-size:14px"></p></div>';
    const botao = fundo.querySelector('button'), aviso = fundo.querySelector('[role=status]');
    botao.onclick = async () => {
      botao.disabled = true;
      aviso.textContent = 'Abrindo o Google…';
      const r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      if (r.error) { botao.disabled = false; aviso.textContent = 'Não deu para entrar. Tente de novo.'; }
    };
    document.body.appendChild(fundo);
  }

  function botaoSair() {
    const onde = document.getElementById('v-conta');
    if (!onde) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Sair da conta Google';
    b.style.cssText = 'display:block;margin:16px auto;padding:10px 16px;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit';
    b.onclick = async () => { await sb.auth.signOut(); location.reload(); };
    onde.appendChild(b);
  }

  async function googleLigado() {
    try {
      const r = await fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } });
      return !!(await r.json()).external?.google;
    } catch { return false; }
  }

  const entrada = (async () => {
    if (!sb) return null;
    let { data: { session } } = await sb.auth.getSession();
    const comGoogle = session && !session.user.is_anonymous;
    if (!comGoogle && await googleLigado()) { telaDeLogin(); return null; }
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) { console.warn(r.error.message); return null; }
      session = r.data.session;
    }
    if (comGoogle) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botaoSair);
      else botaoSair();
    }
    return { sb, uid: session.user.id };
  })().catch(() => null);
  const ligar = () => entrada;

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
