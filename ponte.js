// liga o jogo ao Supabase. Sem config preenchida, o jogo funciona só no aparelho.
(() => {
  const temConfig = SUPABASE_URL && SUPABASE_KEY && window.supabase;
  const sb = temConfig ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

  // Tela de início (e-mail e senha, com confirmação do e-mail por link). Também recebe quem sai.
  const aqui = () => location.origin + location.pathname;
  const recuperando = /type=recovery/.test(location.hash);
  const CAMPO = 'display:block;box-sizing:border-box;width:100%;margin:6px 0 14px;padding:13px;border-radius:8px;border:1px solid #c3cbc7;background:#fff;color:#14251c;font:16px system-ui,sans-serif';
  const BOTAO = 'padding:13px 22px;border:0;border-radius:8px;background:#0b6b52;color:#fff;font:600 16px system-ui,sans-serif';
  const LINK = 'display:block;margin:10px auto 0;padding:4px;border:0;background:none;color:#1a3f9c;text-decoration:underline;font:15px system-ui,sans-serif';
  const CARTAO = 'background:#fff;color:#14251c;border-radius:10px;padding:20px;margin-bottom:14px;text-align:center';

  function fundoDeTela(miolo) {
    document.getElementById('login')?.remove();
    const fundo = document.createElement('div');
    fundo.id = 'login';
    fundo.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:#e9eeeb;color:#14251c;font:16px system-ui,sans-serif;text-align:left';
    fundo.innerHTML = '<div style="background:#0e1a14;color:#f2f5f3;padding:32px 20px;text-align:center">'
      + '<h1 style="margin:0 0 8px;font-size:32px;color:#f2f5f3">Super Manager</h1>'
      + '<p style="margin:0;opacity:.85">Assuma um clube, monte o seu elenco e dispute o ranking.</p></div>'
      + '<div style="max-width:380px;margin:0 auto;padding:16px">' + miolo + '</div>';
    document.body.appendChild(fundo);
    return fundo;
  }

  function telaDeLogin() {
    const fundo = fundoDeTela('<form style="' + CARTAO + '">'
      + '<h2 style="margin:0 0 16px;font-size:26px;color:#14251c">Login</h2>'
      + '<label style="display:block;text-align:left;color:#14251c">E-mail<input name="email" type="email" required autocomplete="email" style="' + CAMPO + '"></label>'
      + '<label style="display:block;text-align:left;color:#14251c">Senha<input name="senha" type="password" required minlength="6" autocomplete="current-password" style="' + CAMPO + '"></label>'
      + '<button value="entrar" style="' + BOTAO + '">Entrar</button>'
      + '<button type="button" data-acao="senha" style="' + LINK + ';margin-top:18px">Esqueceu a senha?</button>'
      + '<button type="button" data-acao="reenviar" style="' + LINK + '">Reenviar e-mail de confirmação</button>'
      + '<p role="status" style="min-height:1.4em;margin:12px 0 0;font-size:14px;color:#14251c"></p>'
      + '<hr style="border:0;border-top:1px solid #d5ddd9;margin:12px 0 16px">'
      + '<span style="margin-right:10px">Novo por aqui?</span>'
      + '<button value="criar" style="' + BOTAO + '">Crie sua conta</button></form>');
    const form = fundo.querySelector('form'), aviso = fundo.querySelector('[role=status]');
    const travar = t => form.querySelectorAll('button').forEach(b => b.disabled = t);
    const explicar = m => /not confirmed/i.test(m) ? 'Confirme o e-mail pelo link antes de entrar.'
      : /not authorized|sending .*email/i.test(m) ? 'O envio de e-mail ainda não está funcionando.'
      : /already registered/i.test(m) ? 'Esse e-mail já tem conta. Toque em Entrar.'
      : /invalid login/i.test(m) ? 'E-mail ou senha errados.'
      : /rate limit|too many|only request this/i.test(m) ? 'Muitas tentativas. Espere um pouco.'
      : 'Não deu certo. Confira os dados e tente de novo.';
    async function fazer(espera, pedido, certo) {
      travar(true);
      aviso.textContent = espera;
      try {
        const r = await pedido();
        if (!r.error && r.data?.session) return location.reload();
        aviso.textContent = r.error ? explicar(r.error.message || '') : certo;
      } catch { aviso.textContent = 'Sem conexão. Tente de novo.'; }
      travar(false);
    }
    form.onsubmit = e => {
      e.preventDefault();
      const dados = { email: form.email.value.trim(), password: form.senha.value };
      if (e.submitter?.value === 'criar')
        fazer('Criando a conta…', () => sb.auth.signUp({ ...dados, options: { emailRedirectTo: aqui() } }),
          'Enviamos um link para o seu e-mail. Toque nele para confirmar. Veja também o spam.');
      else fazer('Entrando…', () => sb.auth.signInWithPassword(dados), '');
    };
    form.querySelectorAll('[data-acao]').forEach(b => b.onclick = () => {
      if (!form.email.reportValidity()) return;
      const email = form.email.value.trim();
      if (b.dataset.acao === 'senha')
        fazer('Enviando…', () => sb.auth.resetPasswordForEmail(email, { redirectTo: aqui() }),
          'Se o e-mail tiver conta, chegará um link para criar outra senha.');
      else fazer('Enviando…', () => sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: aqui() } }),
        'Se a conta estiver esperando confirmação, o link foi enviado de novo.');
    });
  }

  function telaNovaSenha() {
    const fundo = fundoDeTela('<form style="' + CARTAO + '">'
      + '<h2 style="margin:0 0 16px;font-size:24px;color:#14251c">Nova senha</h2>'
      + '<label style="display:block;text-align:left;color:#14251c">Senha nova<input name="senha" type="password" required minlength="6" autocomplete="new-password" style="' + CAMPO + '"></label>'
      + '<button style="' + BOTAO + '">Salvar</button>'
      + '<p role="status" style="min-height:1.4em;margin:12px 0 0;font-size:14px;color:#14251c"></p></form>');
    const form = fundo.querySelector('form');
    form.onsubmit = async e => {
      e.preventDefault();
      const r = await sb.auth.updateUser({ password: form.senha.value });
      if (r.error) fundo.querySelector('[role=status]').textContent = 'Não deu para salvar. Peça um novo link.';
      else location.replace(aqui());
    };
  }

  // "Sair", no menu do perfil, encerra a conta e volta para a tela de início.
  if (sb) document.addEventListener('click', async e => {
    if (!e.target.closest?.('#menuconta [data-go="sair"]')) return;
    e.preventDefault();
    e.stopPropagation();
    await sb.auth.signOut();
    location.replace(aqui());
  }, true);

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
    if (recuperando && session) { telaNovaSenha(); return null; }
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
