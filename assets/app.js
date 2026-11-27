import { CONFIG, fmtPreco, slugify } from './config.js';
import {
  listarProdutos, obterProduto, salvarProduto, excluirProduto, uploadFoto,
  listarPedidos, atualizarPedido, lerConfiguracoes, salvarConfiguracoes,
  inscrever, entrar, sair, sessionAtiva, modoNuvem
} from './db.js';

const $ = seletor => document.querySelector(seletor);
const STATUS_PEDIDO = ['Pendente', 'Pago', 'Em Produção', 'Enviado', 'Concluído', 'Cancelado'];

// Estado local do formulário de anúncios.
let produtos = [];
let pedidos = [];
let fotos = [];
let editandoId = null;
let timerToast = null;

function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, caractere => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[caractere]);
}

function toast(mensagem) {
  const elemento = $('#toast');
  elemento.textContent = mensagem;
  elemento.style.display = 'block';
  clearTimeout(timerToast);
  timerToast = setTimeout(() => { elemento.style.display = 'none'; }, 2500);
}

function mostrarPainel() {
  $('#login').style.display = 'none';
  $('#painel').style.display = '';
}

function mostrarLogin() {
  $('#painel').style.display = 'none';
  $('#login').style.display = '';
}

function mudarView(view) {
  document.querySelectorAll('[data-view]').forEach(botao => {
    botao.classList.toggle('ativo', botao.dataset.view === view);
  });
  document.querySelectorAll('[data-section]').forEach(secao => {
    secao.style.display = secao.dataset.section === view ? '' : 'none';
  });
}

async function carregar() {
  produtos = await listarProdutos();
  pedidos = await listarPedidos();
  const config = await lerConfiguracoes();
  renderDashboard();
  renderProdutos();
  renderPedidos();
  preencherConfig(config);
}

function renderDashboard() {
  const esgotados = produtos.filter(p => p.status === 'Esgotado' || (p.estoque != null && Number(p.estoque) === 0)).length;
  const ativos = produtos.filter(p => p.status !== 'Esgotado' && (p.estoque == null || Number(p.estoque) > 0)).length;
  const leads = pedidos.filter(p => String(p.origem || '').toLowerCase() === 'whatsapp').length;
  $('#cardAtivos').textContent = ativos;
  $('#cardEsgotados').textContent = esgotados;
  $('#cardPedidos').textContent = pedidos.length;
  $('#cardLeads').textContent = leads;
}

function renderProdutos() {
  const alvo = $('#listaProdutos');
  if (!produtos.length) {
    alvo.innerHTML = '<p class="vazio">Nenhum anúncio cadastrado.</p>';
    return;
  }
  alvo.innerHTML = `<table class="tabela">
    <thead><tr><th>Foto</th><th>Anúncio</th><th>Categoria</th><th>Preço</th><th>Status</th><th>Estoque</th><th>Ações</th></tr></thead>
    <tbody>${produtos.map(p => {
      const id = esc(p.id);
      const miniatura = p.fotos && p.fotos[0]
        ? `<img src="${esc(p.fotos[0])}" alt="">`
        : '<span>—</span>';
      return `<tr>
        <td>${miniatura}</td>
        <td>${esc(p.nome)}</td>
        <td>${esc(p.categoria || '—')}</td>
        <td>${esc(fmtPreco(p.preco))}</td>
        <td>${esc(p.status || '—')}</td>
        <td>${esc(p.estoque ?? '—')}</td>
        <td>
          <button type="button" class="btn btn-outline" data-acao="editar" data-id="${id}">Editar</button>
          <button type="button" class="btn btn-outline" data-acao="copiar" data-id="${id}">Copiar link</button>
          <button type="button" class="btn btn-outline" data-acao="excluir" data-id="${id}">Excluir</button>
        </td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const campo = document.createElement('textarea');
    campo.value = texto;
    document.body.appendChild(campo);
    campo.select();
    document.execCommand('copy');
    campo.remove();
  }
}

function fecharFormulario() {
  $('#formProduto').style.display = 'none';
  $('#listaProdutos').style.display = '';
  $('#formProduto').reset();
  fotos = [];
  editandoId = null;
  renderFotos();
}

async function editar(id) {
  const produto = produtos.find(p => String(p.id) === id) || await obterProduto(id);
  if (!produto) return;
  editandoId = produto.id ?? null;
  $('#pNome').value = produto.nome || '';
  $('#pSlug').value = produto.slug || '';
  $('#pDescricao').value = produto.descricao || '';
  $('#pMateriais').value = produto.materiais || '';
  $('#pDimensoes').value = produto.dimensoes || '';
  $('#pCategoria').value = produto.categoria || 'Acessórios';
  $('#pStatus').value = produto.status || 'Disponível';
  $('#pEstoque').value = produto.estoque ?? 0;
  $('#pPreco').value = produto.preco ?? 0;
  $('#pPrecoPromocional').value = produto.preco_promocional ?? 0;
  $('#pDestaque').checked = Boolean(produto.destaque);
  fotos = (produto.fotos || []).map(url => ({ url }));
  renderFotos();
  $('#listaProdutos').style.display = 'none';
  $('#formProduto').style.display = '';
  $('#formProduto').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// A ordem do array de fotos define a imagem principal da vitrine.
function renderFotos() {
  $('#fotosPreview').innerHTML = fotos.map((foto, indice) => {
    const principal = indice === 0;
    return `<div>
      <img src="${esc(foto.url)}" alt="Fotografia ${indice + 1}">
      <button type="button" data-foto-acao="remover" data-indice="${indice}" title="Remover fotografia">Remover</button>
      ${principal
        ? '<span class="selo" style="position:absolute;bottom:2px;left:2px">Principal</span>'
        : `<button type="button" data-foto-acao="principal" data-indice="${indice}" style="top:auto;bottom:2px;left:2px;right:auto" title="Definir como principal">Principal</button>`}
    </div>`;
  }).join('');
}

function adicionarFotos(lista) {
  Array.from(lista).filter(arquivo => arquivo.type.startsWith('image/')).forEach(arquivo => {
    fotos.push({ arquivo, url: URL.createObjectURL(arquivo) });
  });
  renderFotos();
}

function resumirItens(itens) {
  if (Array.isArray(itens)) {
    return itens.map(item => `${item.qtd || item.quantidade || 1}x ${item.nome || item.produto || 'item'}`).join(', ') || '—';
  }
  return itens ? String(itens) : '—';
}

function formatarData(valor) {
  if (!valor) return '—';
  const data = new Date(valor);
  return isNaN(data.getTime()) ? String(valor) : data.toLocaleDateString('pt-BR');
}

function renderPedidos() {
  const alvo = $('#listaPedidos');
  if (!pedidos.length) {
    alvo.innerHTML = '<p class="vazio">Nenhum pedido registrado.</p>';
    return;
  }
  alvo.innerHTML = `<table class="tabela">
    <thead><tr><th>Cliente</th><th>WhatsApp</th><th>Itens</th><th>Total</th><th>Data</th><th>Status</th></tr></thead>
    <tbody>${pedidos.map((pedido, indice) => `<tr>
      <td>${esc(pedido.cliente || pedido.nome || '—')}</td>
      <td>${esc(pedido.whatsapp || pedido.telefone || '—')}</td>
      <td>${esc(resumirItens(pedido.itens))}</td>
      <td>${esc(fmtPreco(pedido.total))}</td>
      <td>${esc(formatarData(pedido.created_at))}</td>
      <td>
        <select data-pedido-indice="${indice}">
          ${STATUS_PEDIDO.map(status => `<option value="${status}"${pedido.status === status ? ' selected' : ''}>${status}</option>`).join('')}
        </select>
      </td>
    </tr>`).join('')}</tbody>
  </table>`;
}

function preencherConfig(config) {
  $('#cfgWhatsapp').value = config.whatsapp ?? CONFIG.WHATSAPP;
  $('#cfgMensagem').value = config.mensagem_padrao ?? config.mensagemPadrao ?? '';
  $('#cfgCheckout').value = config.checkout_url ?? config.checkoutUrl ?? '';
  $('#cfgTitulo').value = config.titulo_home ?? config.tituloHome ?? '';
  $('#cfgTextoHome').value = config.texto_home ?? config.textoHome ?? '';
  $('#cfgTextoBanner').value = config.banner ?? config.textoBanner ?? '';
}

function avisoDemonstracao() {
  return '<div class="aviso">Modo demonstração: os dados ficam apenas neste navegador. Configure o Supabase em assets/config.js para habilitar nuvem e autenticação reais.</div>';
}

document.querySelectorAll('[data-view]').forEach(botao => {
  botao.addEventListener('click', () => mudarView(botao.dataset.view));
});

$('#formLogin').addEventListener('submit', async evento => {
  evento.preventDefault();
  try {
    await entrar($('#loginEmail').value.trim(), $('#loginSenha').value);
    mostrarPainel();
    await carregar();
  } catch (erro) {
    toast(erro.message || 'Não foi possível entrar.');
  }
});

$('#btnSair').addEventListener('click', async () => {
  await sair();
  mostrarLogin();
});

$('#btnNovo').addEventListener('click', () => {
  fecharFormulario();
  $('#pStatus').value = 'Disponível';
  $('#pEstoque').value = '0';
  $('#listaProdutos').style.display = 'none';
  $('#formProduto').style.display = '';
  $('#formProduto').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('#btnCancelar').addEventListener('click', fecharFormulario);

$('#listaProdutos').addEventListener('click', async evento => {
  const botao = evento.target.closest('button[data-acao]');
  if (!botao) return;
  const produto = produtos.find(p => String(p.id) === botao.dataset.id);
  if (!produto) return;
  if (botao.dataset.acao === 'editar') {
    await editar(botao.dataset.id);
  } else if (botao.dataset.acao === 'copiar') {
    const base = CONFIG.VITRINE_URL.replace(/\/$/, '');
    await copiar(base + '#/produto/' + produto.slug);
    toast('Link copiado!');
  } else if (botao.dataset.acao === 'excluir') {
    if (!confirm('Excluir este anúncio?')) return;
    await excluirProduto(botao.dataset.id);
    await carregar();
    toast('Anúncio excluído.');
  }
});

$('#dropzone').addEventListener('click', () => $('#inputFotos').click());
$('#inputFotos').addEventListener('change', evento => {
  adicionarFotos(evento.target.files);
  evento.target.value = '';
});
$('#dropzone').addEventListener('dragover', evento => {
  evento.preventDefault();
  $('#dropzone').style.borderColor = 'var(--dourado)';
});
$('#dropzone').addEventListener('dragleave', () => {
  $('#dropzone').style.borderColor = '';
});
$('#dropzone').addEventListener('drop', evento => {
  evento.preventDefault();
  $('#dropzone').style.borderColor = '';
  adicionarFotos(evento.dataTransfer.files);
});

$('#fotosPreview').addEventListener('click', evento => {
  const botao = evento.target.closest('button[data-foto-acao]');
  if (!botao) return;
  const indice = Number(botao.dataset.indice);
  if (botao.dataset.fotoAcao === 'remover') {
    const [removida] = fotos.splice(indice, 1);
    if (removida && removida.arquivo) URL.revokeObjectURL(removida.url);
  } else {
    fotos.unshift(fotos.splice(indice, 1)[0]);
  }
  renderFotos();
});

$('#formProduto').addEventListener('submit', async evento => {
  evento.preventDefault();
  const nome = $('#pNome').value.trim();
  if (!nome) {
    toast('Informe o nome do anúncio.');
    return;
  }
  try {
    const fotosFinais = [];
    for (const foto of fotos) {
      fotosFinais.push(foto.arquivo ? await uploadFoto(foto.arquivo) : foto.url);
    }
    const produto = {
      ...(editandoId ? { id: editandoId } : {}),
      nome,
      slug: $('#pSlug').value.trim() || slugify(nome),
      descricao: $('#pDescricao').value.trim(),
      materiais: $('#pMateriais').value.trim(),
      dimensoes: $('#pDimensoes').value.trim(),
      categoria: $('#pCategoria').value,
      status: $('#pStatus').value,
      estoque: Number($('#pEstoque').value) || 0,
      preco: Number($('#pPreco').value) || 0,
      preco_promocional: Number($('#pPrecoPromocional').value) || 0,
      destaque: $('#pDestaque').checked,
      fotos: fotosFinais
    };
    await salvarProduto(produto);
    fecharFormulario();
    await carregar();
    toast('Anúncio salvo.');
  } catch (erro) {
    console.error(erro);
    toast('Não foi possível salvar o anúncio.');
  }
});

$('#listaPedidos').addEventListener('change', async evento => {
  const select = evento.target.closest('select[data-pedido-indice]');
  if (!select) return;
  const indice = Number(select.dataset.pedidoIndice);
  const pedido = pedidos[indice];
  if (!pedido) return;
  const status = select.value;
  // Pedidos locais não têm id do banco; o índice identifica o registro.
  const id = pedido.id ?? indice;
  try {
    await atualizarPedido(id, status);
  } catch (erro) {
    console.error(erro);
  }
  pedido.status = status;
  if (!pedido.id) {
    try {
      const chave = 'leydemy_pedidos';
      const lista = JSON.parse(localStorage.getItem(chave) || '[]');
      if (lista[indice]) {
        lista[indice].status = status;
        localStorage.setItem(chave, JSON.stringify(lista));
      }
    } catch (erro) {
      console.warn(erro);
    }
  }
  renderDashboard();
  toast('Status atualizado.');
});

$('#formConfig').addEventListener('submit', async evento => {
  evento.preventDefault();
  try {
    await salvarConfiguracoes({
      whatsapp: $('#cfgWhatsapp').value.trim(),
      mensagem_padrao: $('#cfgMensagem').value.trim(),
      checkout_url: $('#cfgCheckout').value.trim(),
      titulo_home: $('#cfgTitulo').value.trim(),
      texto_home: $('#cfgTextoHome').value.trim(),
      banner: $('#cfgTextoBanner').value.trim()
    });
    toast('Configurações salvas');
  } catch (erro) {
    console.error(erro);
    toast('Não foi possível salvar.');
  }
});

async function init() {
  if (!modoNuvem()) {
    $('#avisoLogin').innerHTML = avisoDemonstracao();
    $('#avisoDashboard').innerHTML = avisoDemonstracao();
  }
  try {
    if (await sessionAtiva()) {
      mostrarPainel();
      await carregar();
    } else {
      mostrarLogin();
    }
  } catch (erro) {
    console.error(erro);
    mostrarLogin();
  }
  await inscrever(() => carregar());
}

init();
