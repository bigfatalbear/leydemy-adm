import { CONFIG } from './config.js';

let cliente = null;
let conexao = null;

const CHAVES = {
  produtos:'leydemy_produtos', pedidos:'leydemy_pedidos', config:'leydemy_config',
  carrinho:'leydemy_carrinho', sessao:'leydemy_sessao'
};

export function modoNuvem() {
  return Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
}

async function obterCliente() {
  if (!modoNuvem()) return null;
  if (cliente) return cliente;
  conexao = conexao || import('https://esm.sh/@supabase/supabase-js@2')
    .then(({ createClient }) => {
      cliente = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
      return cliente;
    })
    .catch(erro => { console.warn('Supabase indisponível:', erro); return null; });
  return conexao;
}

function ler(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
}
function gravar(chave, valor) { localStorage.setItem(chave, JSON.stringify(valor)); }
function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
}

export async function listarProdutos() {
  const c = await obterCliente();
  if (c) {
    const { data, error } = await c.from('produtos').select('*').order('created_at', { ascending:false });
    if (!error) return data || [];
    console.warn(error);
  }
  return ler(CHAVES.produtos, []);
}

export async function obterProduto(chave) {
  return (await listarProdutos()).find(p => p.slug === chave || p.id === chave) || null;
}

export async function salvarProduto(produto) {
  const dados = { ...produto };
  delete dados.created_at;
  const c = await obterCliente();
  if (c) {
    if (produto.id && !String(produto.id).startsWith('local-')) {
      const { error } = await c.from('produtos').update(dados).eq('id', produto.id);
      if (!error) return produto;
    }
    const { data, error } = await c.from('produtos').insert(dados).select().single();
    if (!error) return data;
    console.warn(error);
  }
  const lista = ler(CHAVES.produtos, []);
  const registro = { ...produto, id: produto.id || 'local-' + uid(), created_at:new Date().toISOString() };
  const indice = lista.findIndex(p => p.id === registro.id);
  if (indice >= 0) lista[indice] = registro; else lista.unshift(registro);
  gravar(CHAVES.produtos, lista);
  return registro;
}

export async function excluirProduto(id) {
  const c = await obterCliente();
  if (c) {
    const { error } = await c.from('produtos').delete().eq('id', id);
    if (!error) return;
    console.warn(error);
  }
  gravar(CHAVES.produtos, ler(CHAVES.produtos, []).filter(p => p.id !== id));
}

export async function comprimirImagem(arquivo, ladoMax = 1400, qualidade = 0.82) {
  return new Promise(resolve => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const imagem = new Image();
      imagem.onload = () => {
        const escala = Math.min(1, ladoMax / Math.max(imagem.width, imagem.height));
        const tela = document.createElement('canvas');
        tela.width = Math.round(imagem.width * escala);
        tela.height = Math.round(imagem.height * escala);
        tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
        tela.toBlob(blob => resolve(blob || arquivo), 'image/jpeg', qualidade);
      };
      imagem.onerror = () => resolve(arquivo);
      imagem.src = leitor.result;
    };
    leitor.onerror = () => resolve(arquivo);
    leitor.readAsDataURL(arquivo);
  });
}

export async function uploadFoto(arquivo) {
  const otimizada = await comprimirImagem(arquivo);
  const c = await obterCliente();
  if (c) {
    const extensao = (arquivo.name.split('.').pop() || 'jpg').toLowerCase();
    const nome = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensao}`;
    const { error } = await c.storage.from(CONFIG.BUCKET).upload(nome, otimizada, {
      upsert:true, contentType:'image/jpeg'
    });
    if (!error) return c.storage.from(CONFIG.BUCKET).getPublicUrl(nome).data.publicUrl;
    console.warn(error);
  }
  return new Promise(resolve => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.readAsDataURL(otimizada);
  });
}

export async function listarPedidos() {
  const c = await obterCliente();
  if (c) {
    const { data, error } = await c.from('pedidos').select('*').order('created_at', { ascending:false });
    if (!error) return data || [];
    console.warn(error);
  }
  return ler(CHAVES.pedidos, []);
}

export async function salvarPedido(pedido) {
  const c = await obterCliente();
  if (c) {
    const { data, error } = await c.from('pedidos').insert(pedido).select().single();
    if (!error) return data;
    console.warn(error);
  }
  const registro = { ...pedido, id: 'local-' + uid(), created_at:new Date().toISOString() };
  const lista = ler(CHAVES.pedidos, []);
  lista.unshift(registro);
  gravar(CHAVES.pedidos, lista);
  return registro;
}

export async function atualizarPedido(id, status) {
  const c = await obterCliente();
  if (c) {
    const { error } = await c.from('pedidos').update({ status }).eq('id', id);
    if (!error) return;
    console.warn(error);
  }
  const lista = ler(CHAVES.pedidos, []);
  const pedido = lista.find(p => p.id === id);
  if (pedido) { pedido.status = status; gravar(CHAVES.pedidos, lista); }
}

export async function lerConfiguracoes() {
  const c = await obterCliente();
  if (c) {
    const { data, error } = await c.from('configuracoes').select('*').eq('id', 1).single();
    if (!error && data) return data;
  }
  return ler(CHAVES.config, {});
}

export async function salvarConfiguracoes(valores) {
  const c = await obterCliente();
  if (c) {
    const { error } = await c.from('configuracoes').upsert({ id:1, ...valores });
    if (!error) return;
    console.warn(error);
  }
  gravar(CHAVES.config, { ...ler(CHAVES.config, {}), ...valores });
}

export async function inscrever(callback) {
  const c = await obterCliente();
  if (c) {
    const canal = c.channel('leydemy-sync')
      .on('postgres_changes', { event:'*', schema:'public', table:'produtos' }, callback)
      .on('postgres_changes', { event:'*', schema:'public', table:'pedidos' }, callback)
      .on('postgres_changes', { event:'*', schema:'public', table:'configuracoes' }, callback)
      .subscribe();
    return () => c.removeChannel(canal);
  }
  const ouvinte = evento => { if (evento.key && evento.key.startsWith('leydemy_')) callback(); };
  window.addEventListener('storage', ouvinte);
  return () => window.removeEventListener('storage', ouvinte);
}

export async function entrar(email, senha) {
  const c = await obterCliente();
  if (c) {
    const { error } = await c.auth.signInWithPassword({ email, password:senha });
    if (error) throw error;
    return true;
  }
  if (email === CONFIG.ADMIN_EMAIL && senha === CONFIG.ADMIN_SENHA) {
    sessionStorage.setItem(CHAVES.sessao, '1');
    return true;
  }
  throw new Error('E-mail ou senha inválidos.');
}

export async function sair() {
  const c = await obterCliente();
  if (c) await c.auth.signOut();
  sessionStorage.removeItem(CHAVES.sessao);
}

export async function sessionAtiva() {
  const c = await obterCliente();
  if (c) {
    const { data } = await c.auth.getUser();
    return Boolean(data.user);
  }
  return sessionStorage.getItem(CHAVES.sessao) === '1';
}
