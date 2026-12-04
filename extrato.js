lucide.createIcons();

const CHAVE_MES_FILTRO = 'kash_mes_filtro';

function obterMesFiltroAtual() {
    const selectMes = document.getElementById('mesFiltro');
    const salvo = localStorage.getItem(CHAVE_MES_FILTRO);

    if (salvo && selectMes) {
        const existe = Array.from(selectMes.options).some(opt => opt.value === salvo);
        if (existe) selectMes.value = salvo;
    }

    const valorAtual = selectMes ? selectMes.value : (salvo || 'todos');
    localStorage.setItem(CHAVE_MES_FILTRO, valorAtual);
    return valorAtual;
}

function pertenceAoMesFiltro(dataStr, mesFiltro) {
    if (!mesFiltro || mesFiltro === 'todos') return true;
    if (!dataStr || typeof dataStr !== 'string') return false;
    return dataStr.startsWith(mesFiltro);
}

document.getElementById('mesFiltro')?.addEventListener('change', (e) => {
    localStorage.setItem(CHAVE_MES_FILTRO, e.target.value);
    renderizarExtrato();
});

window.addEventListener('storage', (e) => {
    if (e.key === CHAVE_MES_FILTRO) {
        obterMesFiltroAtual();
        renderizarExtrato();
    }
});

let privacyMode = false;

document.addEventListener('DOMContentLoaded', () => {
    obterMesFiltroAtual();
    const token = localStorage.getItem('kash_token') || sessionStorage.getItem('kash_token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }

    const temaSalvo = localStorage.getItem('kash_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', temaSalvo);
    const themeIcon = document.getElementById('themeIcon');
    if (themeIcon) {
        themeIcon.setAttribute('data-lucide', temaSalvo === 'dark' ? 'sun' : 'moon');
    }

    const transData = document.getElementById('transData');
    if (transData) transData.valueAsDate = new Date();

    renderizarExtrato();
});

// Tema, Privacidade e Logout
document.getElementById('themeToggle')?.addEventListener('click', () => {
    const atual = document.documentElement.getAttribute('data-theme');
    const novoTema = atual === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', novoTema);
    localStorage.setItem('kash_theme', novoTema);
    document.getElementById('themeIcon')?.setAttribute('data-lucide', novoTema === 'dark' ? 'sun' : 'moon');
    lucide.createIcons();
});

document.getElementById('btnLogout')?.addEventListener('click', () => {
    localStorage.removeItem('kash_token');
    sessionStorage.removeItem('kash_token');
    window.location.href = 'index.html';
});

document.getElementById('privacyToggle')?.addEventListener('click', () => {
    privacyMode = !privacyMode;
    document.getElementById('privacyIcon')?.setAttribute('data-lucide', privacyMode ? 'eye-off' : 'eye');
    renderizarExtrato();
});

function formatarMoeda(valor) {
    if (privacyMode) return '••••••••';
    return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(dataStr) {
    if (!dataStr || typeof dataStr !== 'string' || !dataStr.includes('-')) return 'Sem data';
    const [ano, mes, dia] = dataStr.split('-');
    return `${dia}/${mes}/${ano}`;
}

function obterInfoParcelas(transacao) {
    const qtd = Math.max(1, parseInt(transacao.parcelas || transacao.qtdParcelas || 1, 10) || 1);
    const valorBase = parseFloat(transacao.valor) || 0;
    const valorTotal = transacao.valorTotal ? (parseFloat(transacao.valorTotal) || 0) : valorBase;
    const valorParcela = transacao.valorParcela ? (parseFloat(transacao.valorParcela) || 0) : (valorTotal / qtd);

    let parcelasPagas = parseInt(transacao.parcelasPagas ?? 0, 10) || 0;
    if (parcelasPagas < 0) parcelasPagas = 0;
    if (parcelasPagas > qtd) parcelasPagas = qtd;

    const quitadaAvista = qtd === 1 && Boolean(transacao.quitada);
    const parcelasEfetivamentePagas = quitadaAvista ? 1 : parcelasPagas;

    const valorAbatido = Math.min(valorTotal, parcelasEfetivamentePagas * valorParcela);
    const valorRestante = Math.max(0, valorTotal - valorAbatido);

    return {
        isParcelada: qtd > 1,
        qtd,
        valorTotal,
        valorParcela,
        parcelasPagas: parcelasEfetivamentePagas,
        parcelasRestantes: Math.max(0, qtd - parcelasEfetivamentePagas),
        valorAbatido,
        valorRestante
    };
}

function abaterParcelaExtrato(transacaoId) {
    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    const idx = transacoes.findIndex(t => String(t.id) === String(transacaoId));
    if (idx === -1) return;

    const t = transacoes[idx];
    const info = obterInfoParcelas(t);

    if (info.qtd === 1) {
        t.quitada = !t.quitada;
        t.parcelasPagas = t.quitada ? 1 : 0;
        transacoes[idx] = t;
        localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));
        renderizarExtrato();
        mostrarToast(t.quitada ? 'Despesa abatida!' : 'Abatimento desfeito!');
        return;
    }

    if (info.parcelasPagas >= info.qtd) {
        mostrarToast('Todas as parcelas já foram abatidas.');
        return;
    }

    t.parcelasPagas = info.parcelasPagas + 1;
    t.quitada = t.parcelasPagas >= info.qtd;
    transacoes[idx] = t;

    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));
    renderizarExtrato();
    mostrarToast(`Parcela ${t.parcelasPagas}/${info.qtd} abatida!`);
}

function desfazerAbatimentoExtrato(transacaoId) {
    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    const idx = transacoes.findIndex(t => String(t.id) === String(transacaoId));
    if (idx === -1) return;

    const t = transacoes[idx];
    const info = obterInfoParcelas(t);
    if (info.parcelasPagas <= 0) return;

    t.parcelasPagas = info.parcelasPagas - 1;
    t.quitada = false;
    transacoes[idx] = t;

    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));
    renderizarExtrato();
    mostrarToast('Último abatimento desfeito.');
}

function excluirTransacao(transacaoId) {
    let transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    transacoes = transacoes.filter(t => String(t.id) !== String(transacaoId));
    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));
    renderizarExtrato();
    mostrarToast('Transação removida.');
}

function renderizarExtrato() {
    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    const lista = document.getElementById('listaTransacoes');

    const filtroTipo = document.getElementById('filtroTipo')?.value || 'todos';
    const filtroCategoria = (document.getElementById('filtroCategoria')?.value || 'todas').toLowerCase();
    const filtroBusca = (
        document.getElementById('buscaDescricao')?.value ||
        document.getElementById('filtroBusca')?.value ||
        ''
    ).trim().toLowerCase();

    const mesFiltro = obterMesFiltroAtual();

    const filtradas = transacoes
        .filter(t => {
            if (!pertenceAoMesFiltro(t.data, mesFiltro)) return false;
            if (filtroTipo !== 'todos' && filtroTipo !== 'todas' && t.tipo !== filtroTipo) return false;
            if (filtroCategoria !== 'todas') {
                const catTransacao = (t.categoria || '').toLowerCase();
                if (catTransacao !== filtroCategoria) return false;
            }
            if (filtroBusca) {
                const desc = (t.descricao || '').toLowerCase();
                const cat = (t.categoria || '').toLowerCase();
                const cartao = (t.cartaoId || '').toLowerCase();
                return desc.includes(filtroBusca) || cat.includes(filtroBusca) || cartao.includes(filtroBusca);
            }
            return true;
        })
        .sort((a, b) => new Date(b.data || 0) - new Date(a.data || 0));

    let totalReceitas = 0;
    let totalDespesas = 0;

    filtradas.forEach(t => {
        const valor = parseFloat(t.valor) || 0;
        if (t.tipo === 'receita') {
            totalReceitas += valor;
        } else if (t.tipo === 'despesa') {
            if (t.formaPagamento === 'credito') {
                totalDespesas += obterInfoParcelas(t).valorRestante;
            } else {
                totalDespesas += valor;
            }
        }
    });

    const saldo = totalReceitas - totalDespesas;

    const elReceitas = document.getElementById('totalEntradas') || document.getElementById('totalReceitasExtrato');
    const elDespesas = document.getElementById('totalSaidas') || document.getElementById('totalDespesasExtrato');
    const elSaldo = document.getElementById('balancoExtrato') || document.getElementById('saldoExtrato');
    const elContador = document.getElementById('contadorItens');

    if (elReceitas) elReceitas.textContent = formatarMoeda(totalReceitas);
    if (elDespesas) elDespesas.textContent = formatarMoeda(totalDespesas);
    if (elSaldo) elSaldo.textContent = formatarMoeda(saldo);
    if (elContador) elContador.textContent = `${filtradas.length} ${filtradas.length === 1 ? 'registro' : 'registros'}`;

    if (!lista) {
        lucide.createIcons();
        return;
    }

    if (!filtradas.length) {
        lista.innerHTML = `<div class="empty-state">Nenhuma transação encontrada.</div>`;
        lucide.createIcons();
        return;
    }

    lista.innerHTML = filtradas.map(t => {
        const isReceita = t.tipo === 'receita';
        const isCredito = !isReceita && t.formaPagamento === 'credito';
        const info = isCredito ? obterInfoParcelas(t) : null;

        const valorExibido = isCredito ? info.valorRestante : (parseFloat(t.valor) || 0);
        const detalheParcelas = isCredito && info.isParcelada
            ? ` • ${info.qtd}x de ${formatarMoeda(info.valorParcela)} (${info.parcelasPagas}/${info.qtd} abatidas • Total ${formatarMoeda(info.valorTotal)})`
            : (isCredito && info.valorRestante === 0 ? ' • Abatida' : '');

        const cartaoLabel = isCredito && t.cartaoId ? ` • Cartão: ${t.cartaoId}` : '';

        const acoesAbatimento = isCredito
            ? `
                <div style="display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;">
                    ${
                        info.parcelasRestantes > 0
                            ? `<button type="button" class="btn-abater-parcela" onclick="abaterParcelaExtrato('${t.id}')">
                                ${info.isParcelada ? `Abater parcela (${formatarMoeda(info.valorParcela)})` : 'Abater despesa'}
                               </button>`
                            : `<span class="installment-badge">Quitada</span>`
                    }
                    ${
                        info.parcelasPagas > 0
                            ? `<button type="button" class="parcela-pill" onclick="desfazerAbatimentoExtrato('${t.id}')">Desfazer abatimento</button>`
                            : ''
                    }
                </div>
            `
            : '';

        return `
            <div class="transaction-row">
                <div class="trans-left">
                    <div class="trans-info">
                        <h5>${t.descricao}</h5>
                        <span class="trans-meta">
                            ${t.categoria || 'Outros'} • ${formatarData(t.data)}${cartaoLabel}${detalheParcelas}
                        </span>
                        ${acoesAbatimento}
                    </div>
                </div>
                <div class="trans-right" style="display: flex; align-items: center; gap: 10px;">
                    <span class="trans-amount ${isReceita ? 'positive' : 'negative'}">
                        ${isReceita ? '+' : '-'} ${formatarMoeda(valorExibido)}
                    </span>
                    <button type="button" class="btn-delete-card" onclick="excluirTransacao('${t.id}')" title="Excluir">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    lucide.createIcons();
}

document.getElementById('filtroTipo')?.addEventListener('change', renderizarExtrato);
document.getElementById('filtroCategoria')?.addEventListener('change', renderizarExtrato);
document.getElementById('buscaDescricao')?.addEventListener('input', renderizarExtrato);
document.getElementById('filtroBusca')?.addEventListener('input', renderizarExtrato);

// Modal de Nova Transação no Extrato
const transModal = document.getElementById('transactionModal');
const selectFormaPagamento = document.getElementById('transFormaPagamento');
const grupoCartaoEspecifico = document.getElementById('grupoCartaoEspecifico');
const grupoParcelasCartao = document.getElementById('grupoParcelasCartao');
const tabButtons = document.querySelectorAll('.tab-btn');
const transTypeInput = document.getElementById('transType');

tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const tipo = btn.getAttribute('data-type');
        tabButtons.forEach(b => b.classList.toggle('active', b === btn));
        if (transTypeInput) transTypeInput.value = tipo;
        if (tipo === 'receita' && selectFormaPagamento) {
            selectFormaPagamento.value = 'pix';
            atualizarCamposCredito();
        }
    });
});

function carregarCartoesNoSelect() {
    const selectCartaoId = document.getElementById('transCartaoId');
    if (!selectCartaoId) return;
    const cartoes = JSON.parse(localStorage.getItem('kash_cartoes') || localStorage.getItem('cartoes') || '[]');
    if (!cartoes.length) {
        selectCartaoId.innerHTML = `<option value="">Nenhum cartão cadastrado</option>`;
        return;
    }
    selectCartaoId.innerHTML = cartoes.map(c => `<option value="${c.nome || c.id}">${c.nome}</option>`).join('');
}

function atualizarCamposCredito() {
    const isCredito = selectFormaPagamento && selectFormaPagamento.value === 'credito';
    if (grupoCartaoEspecifico) grupoCartaoEspecifico.classList.toggle('hidden', !isCredito);
    if (grupoParcelasCartao) grupoParcelasCartao.classList.toggle('hidden', !isCredito);
    if (isCredito) carregarCartoesNoSelect();
}

selectFormaPagamento?.addEventListener('change', atualizarCamposCredito);

document.getElementById('btnAbrirModalExtrato')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (selectFormaPagamento) selectFormaPagamento.value = 'pix';
    atualizarCamposCredito();
    transModal?.classList.remove('hidden');
    lucide.createIcons();
});

document.getElementById('closeModalBtn')?.addEventListener('click', () => transModal?.classList.add('hidden'));
transModal?.addEventListener('click', (e) => {
    if (e.target === transModal) transModal.classList.add('hidden');
});

document.getElementById('transactionForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const tipo = transTypeInput ? transTypeInput.value : 'despesa';
    const valor = parseFloat(document.getElementById('transValor').value);
    const formaPagamento = tipo === 'despesa' && selectFormaPagamento ? selectFormaPagamento.value : 'pix';
    const parcelas = formaPagamento === 'credito'
        ? Math.max(1, parseInt(document.getElementById('transParcelas')?.value || '1', 10) || 1)
        : 1;
    const valorParcela = valor / parcelas;
    const cartaoId = formaPagamento === 'credito' ? document.getElementById('transCartaoId')?.value || null : null;

    if (isNaN(valor) || valor <= 0) {
        mostrarToast('Insira um valor válido.');
        return;
    }

    const novaTransacao = {
        id: Date.now(),
        tipo,
        valor,
        valorTotal: valor,
        parcelas,
        parcelasPagas: 0,
        quitada: false,
        valorParcela,
        descricao: document.getElementById('transDescricao').value,
        categoria: document.getElementById('transCategoria')?.value || 'outro',
        formaPagamento,
        cartaoId,
        data: document.getElementById('transData')?.value || new Date().toISOString().split('T')[0]
    };

    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    transacoes.push(novaTransacao);
    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));

    transModal?.classList.add('hidden');
    e.target.reset();
    const transData = document.getElementById('transData');
    if (transData) transData.valueAsDate = new Date();
    renderizarExtrato();
    mostrarToast('Transação registrada no GuiaKash!');
});

function mostrarToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}