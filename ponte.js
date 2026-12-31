// liga o jogo ao Supabase. Sem config preenchida, o jogo funciona só no aparelho.
(() => {
  const temConfig = SUPABASE_URL && SUPABASE_KEY && window.supabase;
  const sb = temConfig ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

  // Tela de entrada (e-mail e senha): com confirmação do e-mail por link.
  function telaDeLogin() {
    const fundo = document.createElement('div');
    fundo.id = 'login';
    fundo.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;display:flex;padding:24px;background:#0e1a14;color:#f2f5f3;font:16px system-ui,sans-serif';
    const campo = 'display:block;box-sizing:border-box;width:100%;margin:6px 0 14px;padding:13px;border-radius:8px;border:1px solid #3a5146;background:#16261e;color:#fff;font:16px system-ui,sans-serif';
    fundo.innerHTML = '<form style="width:100%;max-width:340px;margin:auto">'
      + '<h1 style="margin:0 0 8px;font-size:30px;text-align:center">Super Manager</h1>'
      + '<p style="margin:0 0 24px;opacity:.8;text-align:center">Entre para assumir o seu time e disputar o ranking.</p>'
      + '<label style="color:#f2f5f3">E-mail<input name="email" type="email" required autocomplete="email" style="' + campo + '"></label>'
      + '<label style="color:#f2f5f3">Senha<input name="senha" type="password" required minlength="6" autocomplete="current-password" style="' + campo + '"></label>'
      + '<button value="entrar" style="width:100%;padding:14px;border:0;border-radius:8px;background:#fff;color:#14251c;font:600 16px system-ui,sans-serif">Entrar</button>'
      + '<button value="criar" style="width:100%;margin-top:10px;padding:13px;border:1px solid #f2f5f3;border-radius:8px;background:transparent;color:inherit;font:600 16px system-ui,sans-serif">Criar conta</button>'
      + '<p role="status" style="min-height:1.4em;margin:16px 0 0;font-size:14px;text-align:center"></p></form>';
    const form = fundo.querySelector('form'), aviso = fundo.querySelector('[role=status]');
    form.onsubmit = async e => {
      e.preventDefault();
      const criar = e.submitter?.value === 'criar';
      const dados = { email: form.email.value.trim(), password: form.senha.value };
      const botoes = form.querySelectorAll('button');
      const travar = t => botoes.forEach(b => b.disabled = t);
      travar(true);
      aviso.textContent = criar ? 'Criando a conta…' : 'Entrando…';
      try {
        const r = criar ? await sb.auth.signUp({ ...dados, options: { emailRedirectTo: location.origin + location.pathname } }) : await sb.auth.signInWithPassword(dados);
        if (!r.error && r.data.session) return location.reload();
        const m = r.error?.message || '';
        aviso.textContent = !r.error ? 'Enviamos um link para o seu e-mail. Toque nele e depois entre aqui. Veja também o spam.'
          : /not confirmed/i.test(m) ? 'Confirme o e-mail pelo link antes de entrar.'
          : /not authorized|sending .*email/i.test(m) ? 'O envio de e-mail ainda não está funcionando.'
          : /already registered/i.test(m) ? 'Esse e-mail já tem conta. Toque em Entrar.'
          : /invalid login/i.test(m) ? 'E-mail ou senha errados.'
          : /rate limit|too many/i.test(m) ? 'Muitas tentativas. Espere um pouco.'
          : 'Não deu certo. Confira os dados e tente de novo.';
      } catch { aviso.textContent = 'Sem conexão. Tente de novo.'; }
      travar(false);
    };
    document.body.appendChild(fundo);
  }

  function botaoSair() {
    const onde = document.getElementById('v-conta');
    if (!onde) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Sair da conta';
    b.style.cssText = 'display:block;margin:16px auto;padding:10px 16px;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit';
    b.onclick = async () => { await sb.auth.signOut(); location.reload(); };
    onde.appendChild(b);
  }

  async function loginLigado() {
    try {
      const r = await fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } });
      const c = await r.json();
      return !!c.external?.email;
    } catch { return false; }
  }

  const entrada = (async () => {
    if (!sb) return null;
    let { data: { session } } = await sb.auth.getSession();
    const comConta = session && !session.user.is_anonymous;
    if (!comConta && await loginLigado()) { telaDeLogin(); return null; }
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) { console.warn(r.error.message); return null; }
      session = r.data.session;
    }
    if (comConta) {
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
