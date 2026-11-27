export const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  BUCKET: 'pecas',
  WHATSAPP: '554791907945',
  ADMIN_EMAIL: 'admin@leydemy.com',
  ADMIN_SENHA: 'leydemy2026',
  CHECKOUT_URL: '',
  VITRINE_URL: 'https://bigfatalbear.github.io/leydemy-vitrine/',
  MOEDA: 'BRL'
};

export function waLink(texto, numero = CONFIG.WHATSAPP) {
  return 'https://wa.me/' + String(numero || CONFIG.WHATSAPP).replace(/\D/g, '') + '?text=' + encodeURIComponent(texto);
}

export function fmtPreco(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: CONFIG.MOEDA });
}

export function slugify(texto) {
  return String(texto || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'peca-' + Date.now();
}
