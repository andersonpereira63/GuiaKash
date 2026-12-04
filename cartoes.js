lucide.createIcons();

const CARTOES_INICIAIS = [
    { id: 1, nome: 'Nubank Ultravioleta', limite: 6000.00, atual: 1450.00, fechamento: 25, vencimento: 2, cor: 'linear-gradient(135deg, #11212D 0%, #253745 100%)' },
    { id: 2, nome: 'Inter Black', limite: 4500.00, atual: 890.00, fechamento: 10, vencimento: 17, cor: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)' }
];

let privacyMode = false;

document.addEventListener('DOMContentLoaded', () => {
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

    if (!localStorage.getItem('kash_cartoes')) {
        localStorage.setItem('kash_cartoes', JSON.stringify(CARTOES_INICIAIS));
    }

    const transData = document.getElementById('transData');
    if (transData) transData.valueAsDate = new Date();

    renderizarCartoes();
});

// Tema e Privacidade
document.getElementById('themeToggle').addEventListener('click', () => {
    const atual = document.documentElement.getAttribute('data-theme');
    const novoTema = atual === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', novoTema);
    localStorage.setItem('kash_theme', novoTema);
    document.getElementById('themeIcon').setAttribute('data-lucide', novoTema === 'dark' ? 'sun' : 'moon');
    lucide.createIcons();
});

document.getElementById('btnLogout').addEventListener('click', () => {
    localStorage.removeItem('kash_token');
    sessionStorage.removeItem('kash_token');
    window.location.href = 'index.html';
});

document.getElementById('privacyToggle').addEventListener('click', () => {
    privacyMode = !privacyMode;
    document.getElementById('privacyIcon').setAttribute('data-lucide', privacyMode ? 'eye-off' : 'eye');
    renderizarCartoes();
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

function pertenceAoCartao(transacao, cartao) {
    if (transacao.tipo !== 'despesa' || transacao.formaPagamento !== 'credito') return false;
    return String(transacao.cartaoId) === String(cartao.nome) || String(transacao.cartaoId) === String(cartao.id);
}

function obterInfoParcelas(transacao) {
    const qtd = Math.max(1, parseInt(transacao.parcelas || transacao.qtdParcelas || 1, 10) || 1);
    const valorBase = parseFloat(transacao.valor) || 0;
    const valorTotal = transacao.valorTotal ? (parseFloat(transacao.valorTotal) || 0) : valorBase;
    const valorParcela = transacao.valorParcela ? (parseFloat(transacao.valorParcela) || 0) : (valorTotal / qtd);

    let parcelasPagas = parseInt(transacao.parcelasPagas ?? 0, 10) || 0;
    if (parcelasPagas < 0) parcelasPagas = 0;
    if (parcelasPagas > qtd) parcelasPagas = qtd;

    // Se a compra for à vista e estiver marcada como quitada, zera o restante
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

function calcularFaturaCartao(cartao, transacoes) {
    const comprasVinculadas = transacoes.filter(t => pertenceAoCartao(t, cartao));
    if (comprasVinculadas.length > 0) {
        return comprasVinculadas.reduce((acc, t) => acc + obterInfoParcelas(t).valorRestante, 0);
    }
    return parseFloat(cartao.atual) || 0;
}

function alternarParcela(transacaoId, numeroParcela) {
    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    const idx = transacoes.findIndex(t => String(t.id) === String(transacaoId));
    if (idx === -1) return;

    const t = transacoes[idx];
    const info = obterInfoParcelas(t);

    if (info.qtd === 1) {
        t.quitada = !t.quitada;
        t.parcelasPagas = t.quitada ? 1 : 0;
    } else {
        // Se clicar na parcela atual já paga, volta uma; se clicar em parcela em aberto, marca até ela
        if (numeroParcela <= info.parcelasPagas && numeroParcela === info.parcelasPagas) {
            t.parcelasPagas = Math.max(0, info.parcelasPagas - 1);
        } else if (numeroParcela <= info.parcelasPagas) {
            t.parcelasPagas = numeroParcela - 1;
        } else {
            t.parcelasPagas = Math.min(info.qtd, numeroParcela);
        }
        t.quitada = t.parcelasPagas >= info.qtd;
    }

    transacoes[idx] = t;
    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));
    renderizarCartoes();
    mostrarToast(t.quitada ? 'Compra quitada e abatida do cartão!' : 'Abatimento atualizado!');
}

function abaterProximaParcela(transacaoId) {
    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    const idx = transacoes.findIndex(t => String(t.id) === String(transacaoId));
    if (idx === -1) return;

    const t = transacoes[idx];
    const info = obterInfoParcelas(t);

    if (info.parcelasPagas >= info.qtd) {
        mostrarToast('Todas as parcelas desta compra já foram abatidas.');
        return;
    }

    t.parcelasPagas = info.parcelasPagas + 1;
    t.quitada = t.parcelasPagas >= info.qtd;
    transacoes[idx] = t;

    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));
    renderizarCartoes();
    mostrarToast(`Parcela ${t.parcelasPagas}/${info.qtd} abatida (${formatarMoeda(info.valorParcela)})!`);
}

function popularSeletorCartoes(cartoes) {
    const select = document.getElementById('selectCartaoDetalhe');
    if (!select) return;

    const valorAnterior = select.value;

    if (!cartoes.length) {
        select.innerHTML = `<option value="">Nenhum cartão cadastrado</option>`;
        return;
    }

    select.innerHTML = cartoes.map(c =>
        `<option value="${c.id}">${c.nome}</option>`
    ).join('');

    if (valorAnterior && cartoes.some(c => String(c.id) === String(valorAnterior))) {
        select.value = valorAnterior;
    }
}

function renderizarDetalhesCartaoSelecionado(cartoes, transacoes) {
    const select = document.getElementById('selectCartaoDetalhe');
    const container = document.getElementById('resumoCartaoSelecionado');
    if (!select || !container) return;

    if (!cartoes.length) {
        container.innerHTML = `<div class="empty-state">Cadastre um cartão para consultar gastos e parcelas.</div>`;
        lucide.createIcons();
        return;
    }

    const cartaoSelecionado = cartoes.find(c => String(c.id) === String(select.value)) || cartoes[0];
    const compras = transacoes
        .filter(t => pertenceAoCartao(t, cartaoSelecionado))
        .sort((a, b) => new Date(b.data || 0) - new Date(a.data || 0));

    const saldoEmAbertoCartao = calcularFaturaCartao(cartaoSelecionado, transacoes);
    const totalAbatidoCartao = compras.reduce((acc, t) => acc + obterInfoParcelas(t).valorAbatido, 0);
    const comprasParceladas = compras.filter(t => obterInfoParcelas(t).isParcelada);

    const htmlCompras = compras.length === 0
        ? `<div class="empty-state">Nenhuma compra no crédito registrada para este cartão ainda.</div>`
        : compras.map(t => {
            const info = obterInfoParcelas(t);
            const badge = info.isParcelada
                ? `<span class="installment-badge">${info.qtd}x de ${formatarMoeda(info.valorParcela)} • ${info.parcelasPagas}/${info.qtd} abatidas</span>`
                : `<span class="installment-badge avista">${info.valorRestante === 0 ? 'À vista (Abatida)' : 'À vista'}</span>`;

            const listaParcelas = info.isParcelada
                ? `
                    <div class="installment-list">
                        ${Array.from({ length: info.qtd }, (_, i) => {
                            const num = i + 1;
                            const isPaga = num <= info.parcelasPagas;
                            return `
                                <button
                                    type="button"
                                    class="parcela-pill ${isPaga ? 'paga' : ''}"
                                    onclick="alternarParcela('${t.id}', ${num})"
                                    title="Clique para ${isPaga ? 'desfazer abatimento' : 'abater esta parcela'}"
                                >
                                    ${isPaga ? '✓' : '○'} ${num}/${info.qtd}: ${formatarMoeda(info.valorParcela)}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <div class="installment-actions-bar">
                        <span>
                            Abatido: <b>${formatarMoeda(info.valorAbatido)}</b> •
                            Restante: <span class="restante-destaque">${formatarMoeda(info.valorRestante)}</span>
                        </span>
                        ${
                            info.parcelasRestantes > 0
                                ? `<button type="button" class="btn-abater-parcela" onclick="abaterProximaParcela('${t.id}')">Abater próxima parcela (${formatarMoeda(info.valorParcela)})</button>`
                                : `<span>Quitada</span>`
                        }
                    </div>
                `
                : `
                    <div class="installment-actions-bar">
                        <span>Restante: <span class="restante-destaque">${formatarMoeda(info.valorRestante)}</span></span>
                        <button type="button" class="btn-abater-parcela" onclick="alternarParcela('${t.id}', 1)">
                            ${info.valorRestante === 0 ? 'Reabrir compra' : 'Abater compra'}
                        </button>
                    </div>
                `;

            return `
                <div class="transaction-row">
                    <div class="trans-left">
                        <div class="trans-info">
                            <h5>${t.descricao}</h5>
                            <span class="trans-meta">
                                ${t.categoria || 'Outros'} • ${formatarData(t.data)} • Compra total: ${formatarMoeda(info.valorTotal)}
                            </span>
                            <div style="margin-top: 6px;">${badge}</div>
                            ${listaParcelas}
                        </div>
                    </div>
                    <div class="trans-right">
                        <span class="trans-amount ${info.valorRestante === 0 ? 'positive' : 'negative'}">${info.valorRestante === 0 ? '' : '- '}${formatarMoeda(info.valorRestante)}</span>
                    </div>
                </div>
            `;
        }).join('');

    container.innerHTML = `
        <div class="card-selection-summary">
            <div>
                <span class="label">Em aberto em ${cartaoSelecionado.nome}</span>
                <h4 class="negative valor-censuravel">${formatarMoeda(saldoEmAbertoCartao)}</h4>
            </div>
            <div>
                <span class="label">Total já abatido</span>
                <h4 class="positive valor-censuravel">${formatarMoeda(totalAbatidoCartao)}</h4>
            </div>
            <div>
                <span class="label">Compras parceladas</span>
                <h4 class="valor-censuravel">${comprasParceladas.length}</h4>
            </div>
        </div>
        <div class="transactions-list">${htmlCompras}</div>
    `;

    lucide.createIcons();
}

function renderizarCartoes() {
    const cartoes = JSON.parse(localStorage.getItem('kash_cartoes')) || [];
    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes')) || [];
    const grid = document.getElementById('gridCartoes');

    let totalLimite = 0;
    let totalFatura = 0;

    cartoes.forEach(c => {
        totalLimite += Number(c.limite) || 0;
        totalFatura += calcularFaturaCartao(c, transacoes);
    });

    document.getElementById('limiteTotalGeral').textContent = formatarMoeda(totalLimite);
    document.getElementById('faturaAtualGeral').textContent = formatarMoeda(totalFatura);
    document.getElementById('limiteDisponivelGeral').textContent = formatarMoeda(totalLimite - totalFatura);

    if (cartoes.length === 0) {
        grid.innerHTML = `<div class="empty-state">Nenhum cartão cadastrado. Clique em "Novo Cartão" acima.</div>`;
    } else {
        grid.innerHTML = cartoes.map(c => {
            const faturaDoCartao = calcularFaturaCartao(c, transacoes);
            return `
                <div class="credit-card-item" style="background: ${c.cor};">
                    <div class="card-top-info">
                        <h4>${c.nome}</h4>
                        <div class="card-chip"></div>
                    </div>
                    <div class="card-middle-info">
                        <span>Fatura Atual Aberta</span>
                        <h3 class="valor-censuravel">${formatarMoeda(faturaDoCartao)}</h3>
                    </div>
                    <div class="card-footer-info">
                        <div>
                            <span>Limite: <b>${formatarMoeda(Number(c.limite))}</b></span><br>
                            <span>Fecha dia ${c.fechamento} • Vence dia ${c.vencimento}</span>
                        </div>
                        <button type="button" class="btn-delete-card" onclick="excluirCartao(${c.id})" title="Excluir cartão">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    popularSeletorCartoes(cartoes);
    renderizarDetalhesCartaoSelecionado(cartoes, transacoes);
    lucide.createIcons();
}

const selectCartaoDetalhe = document.getElementById('selectCartaoDetalhe');
if (selectCartaoDetalhe) {
    selectCartaoDetalhe.addEventListener('change', () => {
        const cartoes = JSON.parse(localStorage.getItem('kash_cartoes')) || [];
        const transacoes = JSON.parse(localStorage.getItem('kash_transacoes')) || [];
        renderizarDetalhesCartaoSelecionado(cartoes, transacoes);
    });
}

function excluirCartao(id) {
    let cartoes = JSON.parse(localStorage.getItem('kash_cartoes')) || [];
    cartoes = cartoes.filter(c => c.id !== id);
    localStorage.setItem('kash_cartoes', JSON.stringify(cartoes));
    renderizarCartoes();
    mostrarToast('Cartão removido com sucesso.');
}

// Modal de Novo Cartão
const cardModal = document.getElementById('cardModal');
document.getElementById('btnAbrirModalCartao').addEventListener('click', () => {
    cardModal.classList.remove('hidden');
});
document.getElementById('closeCardModalBtn').addEventListener('click', () => {
    cardModal.classList.add('hidden');
});
cardModal.addEventListener('click', (e) => {
    if (e.target === cardModal) cardModal.classList.add('hidden');
});

document.getElementById('cardForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const novoCartao = {
        id: Date.now(),
        nome: document.getElementById('cardNome').value,
        limite: parseFloat(document.getElementById('cardLimite').value),
        atual: 0.00,
        fechamento: parseInt(document.getElementById('cardFechamento').value),
        vencimento: parseInt(document.getElementById('cardVencimento').value),
        cor: document.getElementById('cardCor').value
    };

    const cartoes = JSON.parse(localStorage.getItem('kash_cartoes')) || [];
    cartoes.push(novoCartao);
    localStorage.setItem('kash_cartoes', JSON.stringify(cartoes));

    cardModal.classList.add('hidden');
    e.target.reset();
    renderizarCartoes();
    mostrarToast('Cartão cadastrado com sucesso!');
});

// Modal de Transação da dock
const transModal = document.getElementById('transactionModal');
const selectFormaPagamento = document.getElementById('transFormaPagamento');
const grupoCartaoEspecifico = document.getElementById('grupoCartaoEspecifico');
const grupoParcelasCartao = document.getElementById('grupoParcelasCartao');

function carregarCartoesNoModal() {
    const selectCartaoId = document.getElementById('transCartaoId');
    if (!selectCartaoId) return;

    const cartoes = JSON.parse(localStorage.getItem('kash_cartoes') || '[]');
    if (!cartoes.length) {
        selectCartaoId.innerHTML = `<option value="">Nenhum cartão cadastrado</option>`;
        return;
    }

    selectCartaoId.innerHTML = cartoes.map(c =>
        `<option value="${c.nome}">${c.nome}</option>`
    ).join('');
}

function atualizarCamposCreditoModal() {
    const isCredito = selectFormaPagamento && selectFormaPagamento.value === 'credito';
    if (grupoCartaoEspecifico) {
        grupoCartaoEspecifico.classList.toggle('hidden', !isCredito);
    }
    if (grupoParcelasCartao) {
        grupoParcelasCartao.classList.toggle('hidden', !isCredito);
    }
    if (isCredito) {
        carregarCartoesNoModal();
    }
}

if (selectFormaPagamento) {
    selectFormaPagamento.addEventListener('change', atualizarCamposCreditoModal);
}

document.getElementById('btnAbrirModalTransCartao').addEventListener('click', (e) => {
    e.preventDefault();
    if (selectFormaPagamento) selectFormaPagamento.value = 'credito';
    const parcelasSelect = document.getElementById('transParcelas');
    if (parcelasSelect) parcelasSelect.value = '1';
    atualizarCamposCreditoModal();
    transModal.classList.remove('hidden');
    lucide.createIcons();
});

document.getElementById('closeModalBtn').addEventListener('click', () => transModal.classList.add('hidden'));

document.getElementById('transactionForm').addEventListener('submit', (e) => {
    e.preventDefault();

    const formaPagamento = selectFormaPagamento ? selectFormaPagamento.value : 'credito';
    const parcelas = formaPagamento === 'credito'
        ? Math.max(1, parseInt(document.getElementById('transParcelas')?.value || '1', 10) || 1)
        : 1;
    const valorTotal = parseFloat(document.getElementById('transValor').value);
    const valorParcela = valorTotal / parcelas;
    const cartaoId = formaPagamento === 'credito' ? document.getElementById('transCartaoId')?.value || null : null;

    const novaTransacao = {
        id: Date.now(),
        tipo: document.getElementById('transType')?.value || 'despesa',
        valor: valorTotal,
        valorTotal,
        parcelas,
        parcelasPagas: 0,
        quitada: false,
        valorParcela,
        descricao: document.getElementById('transDescricao').value,
        categoria: document.getElementById('transCategoria')?.value || 'Outros',
        formaPagamento,
        cartaoId,
        data: document.getElementById('transData')?.value || new Date().toISOString().split('T')[0]
    };

    const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    transacoes.push(novaTransacao);
    localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));

    transModal.classList.add('hidden');
    e.target.reset();
    const transData = document.getElementById('transData');
    if (transData) transData.valueAsDate = new Date();
    renderizarCartoes();
    mostrarToast('Transação registrada no GuiaKash!');
});

function mostrarToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}