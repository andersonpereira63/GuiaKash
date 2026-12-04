// Configuração do Cliente Supabase
const SUPABASE_URL = 'https://gjtwlfgyqzsywpqcwfck.supabase.co/rest/v1/';
const SUPABASE_KEY = 'sb_publishable_LNCdf8ki_Nqd3cM0OvBDag_q1n73bW7';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

function getUserId() {
    return localStorage.getItem('kash_user_email') || 'anderson_kash';
}

// 1. Seta os dados da nuvem para o localStorage ao abrir o app
async function sincronizarNuvemParaLocal() {
    const userId = getUserId();

    // Sincronizar Transações
    const { data: transacoes } = await supabaseClient.from('transacoes').select('*').eq('user_id', userId);
    if (transacoes && transacoes.length > 0) {
        const formatadas = transacoes.map(t => ({
            id: Number(t.id),
            tipo: t.tipo,
            valor: Number(t.valor),
            descricao: t.descricao,
            categoria: t.categoria,
            formaPagamento: t.forma_pagamento,
            cartaoId: t.cartao_id,
            data: t.data
        }));
        localStorage.setItem('kash_transacoes', JSON.stringify(formatadas));
    }

    // Sincronizar Cartões
    const { data: cartoes } = await supabaseClient.from('cartoes').select('*').eq('user_id', userId);
    if (cartoes && cartoes.length > 0) {
        localStorage.setItem('kash_cartoes', JSON.stringify(cartoes));
    }

    // Sincronizar Metas
    const { data: metas } = await supabaseClient.from('metas').select('*').eq('user_id', userId);
    if (metas && metas.length > 0) {
        const metasFormatadas = metas.map(m => ({
            id: Number(m.id),
            nome: m.nome,
            valorAtual: Number(m.valor_atual),
            metaTotal: Number(m.meta_total)
        }));
        localStorage.setItem('kash_metas', JSON.stringify(metasFormatadas));
    }
}

// 2. Funções auxiliares para salvar na nuvem em tempo real
async function salvarTransacaoNuvem(t) {
    await supabaseClient.from('transacoes').upsert({
        id: t.id,
        user_id: getUserId(),
        tipo: t.tipo,
        valor: t.valor,
        descricao: t.descricao,
        categoria: t.categoria,
        forma_pagamento: t.formaPagamento,
        cartao_id: t.cartaoId || null,
        data: t.data
    });
}

async function excluirTransacaoNuvem(id) {
    await supabaseClient.from('transacoes').delete().eq('id', id);
}