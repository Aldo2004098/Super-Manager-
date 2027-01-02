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
    if (eu) await salvar(eu);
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
    b.onclick = async () => { if (eu) await salvar(eu); await sb.auth.signOut(); location.reload(); };
    onde.appendChild(b);
  }

  // ---- Cada conta tem o seu jogo, guardado na tabela "jogos". ----
  // A troca de jogo é feita no começo da página, antes de o jogo ler o aparelho.
  const minhasChaves = () => Object.keys(localStorage).filter(k => k.startsWith('sm-'));
  const retrato = () => Object.fromEntries(minhasChaves().filter(k => k !== 'sm-pendente').map(k => [k, localStorage.getItem(k)]));
  const temJogo = () => localStorage.getItem('sm-caixa2') !== null && !localStorage.getItem('sm-pendente');
  try {
    const t = JSON.parse(localStorage.getItem('conta-troca'));
    if (t) {
      minhasChaves().forEach(k => localStorage.removeItem(k));
      Object.entries(t.dados || {}).forEach(([k, v]) => localStorage.setItem(k, v));
      localStorage.setItem('conta-dono', t.dono);
      if (t.nuvem) localStorage.setItem('conta-nuvem', t.nuvem); else localStorage.removeItem('conta-nuvem');
      localStorage.removeItem('conta-troca');
    }
  } catch (e) { console.warn(e); }

  function trocarPara(dono, dados, nuvem) {
    localStorage.setItem('conta-troca', JSON.stringify({ dono, dados, nuvem }));
    location.reload();
  }

  // Devolve true quando a página vai recarregar com o jogo certo.
  async function sincronizar(uid, adm) {
    const r = await sb.from('jogos').select('dados,atualizado').eq('uid', uid).maybeSingle();
    if (r.error) throw r.error;
    const nuvem = r.data, dono = localStorage.getItem('conta-dono');
    if (dono === uid) {
      if (nuvem && nuvem.atualizado !== localStorage.getItem('conta-nuvem')) { trocarPara(uid, nuvem.dados, nuvem.atualizado); return true; }
      return false;
    }
    let ficaComEste = false;
    if (dono && temJogo()) localStorage.setItem('copia-' + dono, JSON.stringify(retrato()));
    else if (!dono && temJogo()) {
      // jogo salvo antes de existirem contas: não pode ir para quem repetiria o time de outra pessoa
      let nome = null;
      try { nome = JSON.parse(localStorage.getItem('sm-clube'))?.nome; } catch {}
      const rk = await sb.from('docs').select('uid,data').eq('colecao', 'ranking');
      if (rk.error) throw rk.error;
      const repetido = !!nome && rk.data.some(l => l.uid !== uid && l.data.time === nome);
      ficaComEste = adm || !repetido;
      if (!ficaComEste) {
        localStorage.setItem('copia-antiga', JSON.stringify(retrato()));
        await sb.from('docs').delete().eq('colecao', 'ranking').eq('id', uid);
      }
    }
    if (nuvem) { trocarPara(uid, nuvem.dados, nuvem.atualizado); return true; }
    if (ficaComEste) { localStorage.setItem('conta-dono', uid); localStorage.removeItem('conta-nuvem'); return false; }
    const chave = localStorage.getItem('copia-' + uid) ? 'copia-' + uid : adm && localStorage.getItem('copia-antiga') ? 'copia-antiga' : null;
    const copia = chave ? JSON.parse(localStorage.getItem(chave)) : {};
    if (chave === 'copia-antiga') localStorage.removeItem(chave);
    trocarPara(uid, copia, null);
    return true;
  }

  let salvando = null, ultimo = '';
  function salvar(uid) {
    if (salvando) return salvando;
    if (localStorage.getItem('conta-dono') !== uid || localStorage.getItem('conta-troca') || !temJogo()) return Promise.resolve();
    const dados = retrato(), texto = JSON.stringify(dados);
    if (texto === ultimo) return Promise.resolve();
    salvando = (async () => {
      const antes = localStorage.getItem('conta-nuvem'), linha = { uid, dados, atualizado: new Date().toISOString() };
      const r = antes
        ? await sb.from('jogos').update(linha).eq('uid', uid).eq('atualizado', antes).select('atualizado')
        : await sb.from('jogos').upsert(linha).select('atualizado');
      if (r.error) return;
      if (!r.data.length) return location.reload(); // outro aparelho salvou depois: busca o mais novo
      localStorage.setItem('conta-nuvem', r.data[0].atualizado);
      ultimo = texto;
    })().catch(() => {}).finally(() => { salvando = null; });
    return salvando;
  }

  // Guarda a vaga do time desta conta, para ninguém mais escolher o mesmo.
  async function reservar(uid, adm) {
    if (!temJogo()) return;
    let j = null, nome = null, pessoa = '';
    try {
      j = JSON.parse(localStorage.getItem('sm-jogador'));
      nome = JSON.parse(localStorage.getItem('sm-clube'))?.nome;
      pessoa = JSON.parse(localStorage.getItem('sm-user'))?.nome || '';
    } catch {}
    const i = j?.i ?? (adm ? 1 : null); // o time original do jogo é o número 1
    if (i !== null) await sb.from('docs').insert({ colecao: 'vagas', id: 't' + i, data: { uid, time: j?.time || nome || '', presidente: pessoa } });
  }

  // ---- ADM: o banco só aceita estas ações de quem está na tabela "admins". ----
  const lerLocal = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const gravarLocal = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const milhoes = v => v.toLocaleString('pt-BR') + ' Ω';

  // Entrega ao time o que o ADM enviou. Cada ação é marcada antes, para não repetir.
  async function receber(uid) {
    if (!temJogo()) return false; // ainda não assumiu um time
    const r = await sb.from('acoes').select('id,tipo,dados').eq('alvo', uid).is('aplicada', null).order('id');
    let mudou = false;
    for (const a of r.data || []) {
      const m = await sb.from('acoes').update({ aplicada: new Date().toISOString() }).eq('id', a.id).is('aplicada', null).select('id');
      if (!m.data?.length) continue;
      let texto = '';
      if (a.tipo === 'dinheiro') {
        const v = Number(a.dados.valor) || 0;
        gravarLocal('sm-caixa2', lerLocal('sm-caixa2', 0) + v);
        texto = 'O ADM adicionou ' + milhoes(v) + ' ao seu caixa.';
      } else if (a.tipo === 'torcida') {
        const v = Number(a.dados.valor) || 0, am = lerLocal('sm-amistoso', { torcida: 0, hist: [] });
        am.torcida = (am.torcida || 0) + v;
        gravarLocal('sm-amistoso', am);
        texto = 'O ADM adicionou ' + v.toLocaleString('pt-BR') + ' torcedores ao seu time.';
      } else {
        const lista = lerLocal('sm-contratados', []), j = a.dados.jogador;
        if (!Array.isArray(j)) continue;
        const usados = [...Object.values(lerLocal('sm-elenco', {})).flat(), ...lista].map(x => x[0]);
        let nome = String(j[0]), n = 2;
        while (usados.includes(nome)) nome = j[0] + ' ' + n++;
        lista.push([nome, ...j.slice(1)]);
        gravarLocal('sm-contratados', lista);
        texto = 'O ADM colocou ' + nome + ' (força ' + j[8] + ') no seu elenco.';
      }
      gravarLocal('sm-msgs', [[texto, new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }), false], ...lerLocal('sm-msgs', [])].slice(0, 50));
      mudou = true;
    }
    return mudou;
  }

  function el(tag, texto, estilo) {
    const e = document.createElement(tag);
    if (texto) e.textContent = texto;
    if (estilo) e.style.cssText = estilo;
    return e;
  }
  const B = 'padding:10px 14px;margin:4px 6px 4px 0;border:0;border-radius:8px;background:#0b6b52;color:#fff;font:600 14px system-ui,sans-serif';
  const PERIGO = B + ';background:#b3261e';
  const C = 'display:block;box-sizing:border-box;width:100%;margin:4px 0 10px;padding:11px;border-radius:8px;border:1px solid #c3cbc7;background:#fff;color:#14251c;font:16px system-ui,sans-serif';

  function campo(rotulo, entrada) {
    const l = el('label', rotulo, 'display:block;color:#14251c');
    entrada.style.cssText = C;
    l.appendChild(entrada);
    return l;
  }
  const entradaDe = (tipo, valor, attrs = {}) => Object.assign(el('input'), { type: tipo, value: valor, ...attrs });
  const escolha = opcoes => { const s = el('select'); opcoes.forEach(([v, t]) => s.add(new Option(t, v))); return s; };

  async function painel() {
    document.getElementById('adm')?.remove();
    const fundo = el('div', '', 'position:fixed;inset:0;z-index:9998;overflow:auto;background:#e9eeeb;color:#14251c;font:16px system-ui,sans-serif;text-align:left;padding:16px');
    fundo.id = 'adm';
    const caixa = el('div', '', 'max-width:420px;margin:0 auto');
    const fechar = el('button', 'Fechar', B);
    fechar.onclick = () => location.reload();
    const aviso = el('p', 'Carregando…', 'position:sticky;top:0;margin:8px 0;padding:8px;border-radius:8px;background:#fff3c4;color:#14251c');
    aviso.setAttribute('role', 'status');
    const corpo = el('div');
    caixa.append(el('h1', 'Painel ADM', 'margin:0 0 8px;font-size:26px;color:#14251c'), fechar, aviso, corpo);
    fundo.appendChild(caixa);
    document.body.appendChild(fundo);

    const [rk, ban, mod] = await Promise.all([
      sb.from('docs').select('id,data').eq('colecao', 'ranking'),
      sb.from('banidos').select('uid,nome'),
      sb.from('modelos').select('id,dados').order('id')
    ]);
    if (rk.error || ban.error || mod.error) { aviso.textContent = 'Não deu para carregar. Feche e tente de novo.'; return; }
    aviso.textContent = 'O dinheiro, a torcida e os jogadores chegam quando o dono do time abrir o jogo.';

    async function enviar(pedido, certo) {
      aviso.textContent = 'Enviando…';
      const r = await pedido();
      aviso.textContent = r.error ? 'Não deu certo. Tente de novo.' : certo;
      return !r.error;
    }
    const cartao = titulo => {
      const c = el('section', '', 'background:#fff;border-radius:10px;padding:14px;margin-bottom:12px');
      c.appendChild(el('h2', titulo, 'margin:0 0 8px;font-size:18px;color:#14251c'));
      corpo.appendChild(c);
      return c;
    };
    const nomeDe = d => (d.data.time || 'Sem nome') + (d.data.presidente ? ' · ' + d.data.presidente : '');

    corpo.appendChild(el('h2', 'Times dos jogadores', 'font-size:20px;color:#14251c'));
    for (const t of rk.data) {
      const c = cartao(nomeDe(t));
      const dar = v => confirmar(() => enviar(() => sb.from('acoes').insert({ alvo: t.id, tipo: 'dinheiro', dados: { valor: v } }), milhoes(v) + ' enviados para ' + t.data.time + '.'));
      const cem = el('button', '+100M', B);
      cem.onclick = () => enviar(() => sb.from('acoes').insert({ alvo: t.id, tipo: 'dinheiro', dados: { valor: 1e8 } }), '100.000.000 Ω enviados para ' + t.data.time + '.');
      const quanto = entradaDe('number', '200', { min: 1, max: 10000 });
      const outro = el('button', 'Enviar valor', B);
      outro.onclick = () => { const v = Math.round(Number(quanto.value) * 1e6); if (v > 0 && v <= 1e10) dar(v); else aviso.textContent = 'Digite de 1 a 10000 milhões.'; };
      c.append(cem, campo('Outro valor, em milhões', quanto), outro);
      const fas = entradaDe('number', '10000', { min: 1, max: 10000000 });
      const porFas = el('button', 'Adicionar torcida', B);
      porFas.onclick = () => {
        const v = Math.round(Number(fas.value));
        if (v > 0 && v <= 1e7) enviar(() => sb.from('acoes').insert({ alvo: t.id, tipo: 'torcida', dados: { valor: v } }), v.toLocaleString('pt-BR') + ' torcedores enviados para ' + t.data.time + '.');
        else aviso.textContent = 'Digite de 1 a 10.000.000 torcedores.';
      };
      c.append(campo('Torcedores para adicionar', fas), porFas);
      if (t.id !== eu) {
        const banir = el('button', 'Banir', PERIGO);
        banir.onclick = () => confirmar(async () => {
          if (!await enviar(() => sb.from('banidos').insert({ uid: t.id, nome: nomeDe(t) }), t.data.time + ' foi banido.')) return;
          await sb.from('docs').delete().eq('uid', t.id);
          painel();
        }, banir, 'Toque de novo para banir');
        c.appendChild(banir);
      }
    }
    function confirmar(acao, botao, pergunta) {
      if (!botao) return acao();
      if (botao.dataset.certeza) return acao();
      botao.dataset.certeza = '1';
      botao.textContent = pergunta;
    }

    if (ban.data.length) {
      const c = cartao('Banidos');
      for (const b of ban.data) {
        const volta = el('button', 'Desbanir ' + (b.nome || ''), B);
        volta.onclick = async () => { if (await enviar(() => sb.from('banidos').delete().eq('uid', b.uid), 'Desbanido.')) painel(); };
        c.appendChild(volta);
      }
    }

    const novo = cartao('Criar jogador');
    const nome = entradaDe('text', '', { maxLength: 30 }), forca = entradaDe('number', '80', { min: 1, max: 99 }), idade = entradaDe('number', '22', { min: 15, max: 45 }), pais = entradaDe('text', 'Brasil', { maxLength: 20 });
    const pos = escolha(['Goleiro', 'Zagueiro', 'Lateral', 'Volante', 'Meia', 'Atacante'].map(p => [p, p]));
    const criar = el('button', 'Criar jogador', B);
    criar.onclick = async () => {
      const f = Math.round(Number(forca.value)), i = Math.round(Number(idade.value)), n = nome.value.trim();
      if (!n || !(f >= 1 && f <= 99) || !(i >= 15 && i <= 45)) { aviso.textContent = 'Preencha o nome, força de 1 a 99 e idade de 15 a 45.'; return; }
      const jogador = [n, 1 + Math.floor(Math.random() * 98), pos.value, pais.value.trim() || 'Brasil', i, 4, f * f * f * 20, 0, f];
      if (await enviar(() => sb.from('modelos').insert({ dados: { jogador } }), n + ' criado.')) painel();
    };
    novo.append(campo('Nome', nome), campo('Posição', pos), campo('Força (1 a 99)', forca), campo('Idade', idade), campo('País', pais), criar);

    const lista = cartao('Adicionar jogador a um time');
    if (!mod.data.length) lista.appendChild(el('p', 'Crie um jogador primeiro.'));
    else if (!rk.data.length) lista.appendChild(el('p', 'Nenhum time de jogador ainda.'));
    else {
      const qual = escolha(mod.data.map(m => [m.id, m.dados.jogador[0] + ' (' + m.dados.jogador[2] + ', ' + m.dados.jogador[8] + ')']));
      const para = escolha(rk.data.map(t => [t.id, nomeDe(t)]));
      const mandar = el('button', 'Adicionar ao time', B);
      mandar.onclick = () => {
        const m = mod.data.find(x => String(x.id) === qual.value);
        enviar(() => sb.from('acoes').insert({ alvo: para.value, tipo: 'jogador', dados: m.dados }), m.dados.jogador[0] + ' enviado.');
      };
      lista.append(campo('Jogador', qual), campo('Time', para), mandar);
    }
  }
  let eu = null;

  function botaoAdm() {
    const onde = document.querySelector('#menuconta .wrap');
    if (!onde) return;
    const b = el('button', '👑 Painel ADM');
    b.type = 'button';
    b.onclick = painel;
    onde.prepend(b);
  }
  const quandoPronta = f => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', f) : f();

  function telaBanido() {
    const fundo = fundoDeTela('<div style="' + CARTAO + '"><h2 style="margin:0 0 10px;color:#14251c">Conta banida</h2><p>Esta conta foi banida pelo ADM.</p><button type="button" style="' + BOTAO + '">Sair</button></div>');
    fundo.querySelector('button').onclick = async () => { await sb.auth.signOut(); location.replace(aqui()); };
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
      eu = session.user.id;
      if (localStorage.getItem('conta-dono') !== eu) fundoDeTela('<p style="text-align:center">Carregando o seu time…</p>');
      try {
        const [banido, dono] = await Promise.all([
          sb.from('banidos').select('uid').eq('uid', eu).maybeSingle(),
          sb.from('admins').select('uid').eq('uid', eu).maybeSingle()
        ]);
        if (banido.data) { telaBanido(); return null; }
        const adm = !!dono.data;
        if (await sincronizar(eu, adm)) return null;
        document.getElementById('login')?.remove();
        if (adm) quandoPronta(botaoAdm);
        else document.head.appendChild(el('style', '#assumir details,#importar-jogo,#save-texto{display:none!important}'));
        quandoPronta(botaoSair);
        if (await receber(eu)) { trocarPara(eu, retrato(), localStorage.getItem('conta-nuvem')); return null; }
        await reservar(eu, adm);
        await salvar(eu);
        setInterval(() => salvar(eu), 15000);
        document.addEventListener('visibilitychange', () => salvar(eu));
      } catch (e) {
        console.warn(e);
        if (localStorage.getItem('conta-dono') !== eu) {
          const f = fundoDeTela('<div style="' + CARTAO + '"><p>Não deu para carregar o seu time.</p><button type="button" style="' + BOTAO + '">Tentar de novo</button></div>');
          f.querySelector('button').onclick = () => location.reload();
          return null;
        }
      }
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
      if (nome === 'user') return { isOwner: async () => false, id: async () => c.uid, criado: async () => Date.parse((await c.sb.auth.getUser()).data.user?.created_at) || 0 };
      if (nome === 'db') return banco(c);
      return null;
    }
  };
})();
