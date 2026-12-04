lucide.createIcons();

let cashflowChartInstance = null;
const CHAVE_MES_FILTRO = 'kash_mes_filtro';

function obterMesFiltroAtual() {
    const selectMes = document.getElementById('mesFiltro');
    const salvo = localStorage.getItem(CHAVE_MES_FILTRO);

    if (salvo && selectMes) {
        const existe = Array.from(selectMes.options).some(opt => opt.value === salvo);
        if (existe) selectMes.value = salvo;
    }

    const valorAtual = selectMes ? selectMes.value : (salvo || '2026-12');
    localStorage.setItem(CHAVE_MES_FILTRO, valorAtual);
    return valorAtual;
}

function pertenceAoMesFiltro(dataStr, mesFiltro) {
    if (!mesFiltro || mesFiltro === 'todos') return true;
    if (!dataStr || typeof dataStr !== 'string') return false;
    return dataStr.startsWith(mesFiltro);
}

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

    obterMesFiltroAtual();
    atualizarDashboardDinamico();

    const rendaSalva = localStorage.getItem('kash_renda_mensal');
    const inputRenda = document.getElementById('worthRenda');
    if (rendaSalva && inputRenda) {
        inputRenda.value = rendaSalva;
    }
});

// Escutar troca de mês no Dashboard
document.getElementById('mesFiltro')?.addEventListener('change', (e) => {
    localStorage.setItem(CHAVE_MES_FILTRO, e.target.value);
    atualizarDashboardDinamico();
});

// Sincronizar caso o mês seja alterado em outra aba
window.addEventListener('storage', (e) => {
    if (e.key === CHAVE_MES_FILTRO) {
        obterMesFiltroAtual();
        atualizarDashboardDinamico();
    }
});

// Tema
const themeToggle = document.getElementById('themeToggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const atual = document.documentElement.getAttribute('data-theme');
        const novoTema = atual === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', novoTema);
        localStorage.setItem('kash_theme', novoTema);
        const themeIcon = document.getElementById('themeIcon');
        if (themeIcon) {
            themeIcon.setAttribute('data-lucide', novoTema === 'dark' ? 'sun' : 'moon');
        }
        lucide.createIcons();
        atualizarDashboardDinamico();
    });
}

// Logout
const btnLogout = document.getElementById('btnLogout');
if (btnLogout) {
    btnLogout.addEventListener('click', () => {
        localStorage.removeItem('kash_token');
        sessionStorage.removeItem('kash_token');
        mostrarToast('Sessão encerrada com segurança.');
        setTimeout(() => window.location.href = 'index.html', 1000);
    });
}

// Privacidade
let privacyMode = false;
const privacyToggle = document.getElementById('privacyToggle');
if (privacyToggle) {
    privacyToggle.addEventListener('click', () => {
        privacyMode = !privacyMode;
        const icon = document.getElementById('privacyIcon');
        if (icon) {
            icon.setAttribute('data-lucide', privacyMode ? 'eye-off' : 'eye');
        }
        lucide.createIcons();

        document.querySelectorAll('.valor-censuravel').forEach(el => {
            if (privacyMode) {
                el.dataset.original = el.textContent;
                el.textContent = '••••••••';
            } else {
                el.textContent = el.dataset.original || 'R$ 0,00';
            }
        });
        mostrarToast(privacyMode ? 'Modo de privacidade ativado' : 'Valores exibidos');
    });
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

function obterValorEfetivoTransacao(transacao) {
    if (transacao.tipo === 'despesa' && transacao.formaPagamento === 'credito') {
        return obterInfoParcelas(transacao).valorRestante;
    }
    return parseFloat(transacao.valor) || 0;
}

const selectFormaPagamento = document.getElementById('transFormaPagamento');
const grupoCartaoEspecifico = document.getElementById('grupoCartaoEspecifico');
const grupoParcelasCartao = document.getElementById('grupoParcelasCartao');

function carregarCartoesNoSelect() {
    const selectCartaoId = document.getElementById('transCartaoId');
    if (!selectCartaoId) return;

    const cartoes = JSON.parse(localStorage.getItem('kash_cartoes') || localStorage.getItem('cartoes') || '[]');

    if (cartoes.length === 0) {
        selectCartaoId.innerHTML = `<option value="">Nenhum cartão cadastrado</option>`;
        return;
    }

    selectCartaoId.innerHTML = cartoes.map(c => `
        <option value="${c.nome || c.id}">${c.nome || 'Cartão'} (Limite: R$ ${parseFloat(c.limite || c.limiteTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})</option>
    `).join('');
}

function atualizarVisibilidadeCartao() {
    if (!selectFormaPagamento) return;
    const isCredito = selectFormaPagamento.value === 'credito';
    if (grupoCartaoEspecifico) grupoCartaoEspecifico.classList.toggle('hidden', !isCredito);
    if (grupoParcelasCartao) grupoParcelasCartao.classList.toggle('hidden', !isCredito);
    if (isCredito) carregarCartoesNoSelect();
}

if (selectFormaPagamento) {
    selectFormaPagamento.addEventListener('change', atualizarVisibilidadeCartao);
}

function atualizarDashboardDinamico() {
    const todasTransacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
    const mesFiltro = obterMesFiltroAtual();
    const transacoes = todasTransacoes.filter(t => pertenceAoMesFiltro(t.data, mesFiltro));
    const cartoes = JSON.parse(localStorage.getItem('kash_cartoes') || localStorage.getItem('cartoes') || '[]');

    let totalReceitas = 0;
    let totalDespesas = 0;
    let faturaCartao = 0;
    let limiteTotalCartao = 0;

    if (cartoes.length > 0) {
        cartoes.forEach(c => {
            const lim = parseFloat(c.limite || c.limiteTotal || c.valorLimite) || 0;
            limiteTotalCartao += lim;
        });
    } else {
        limiteTotalCartao = parseFloat(localStorage.getItem('kash_limite_cartao')) || 0;
    }

    transacoes.forEach(t => {
        const valorBruto = parseFloat(t.valor) || 0;
        if (t.tipo === 'receita') {
            totalReceitas += valorBruto;
        } else if (t.tipo === 'despesa') {
            if (t.formaPagamento === 'credito') {
                const restante = obterInfoParcelas(t).valorRestante;
                totalDespesas += restante;
                faturaCartao += restante;
            } else {
                totalDespesas += valorBruto;
            }
        }
    });

    const saldoTotal = totalReceitas - totalDespesas;
    const formatarMoeda = (val) => `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const cardSaldo = document.getElementById('cardSaldoTotal') || document.querySelector('.balance-card h3');
    if (cardSaldo) {
        const textoSaldo = formatarMoeda(saldoTotal);
        cardSaldo.dataset.original = textoSaldo;
        cardSaldo.textContent = privacyMode ? '••••••••' : textoSaldo;
    }

    const detalhesBalance = document.querySelectorAll('.balance-details span');
    if (detalhesBalance.length >= 2) {
        detalhesBalance[0].innerHTML = `<i data-lucide="arrow-up-right"></i> Receitas: ${privacyMode ? '••••••••' : formatarMoeda(totalReceitas)}`;
        detalhesBalance[1].innerHTML = `<i data-lucide="arrow-down-right"></i> Despesas: ${privacyMode ? '••••••••' : formatarMoeda(totalDespesas)}`;
    }

    const cardFatura = document.getElementById('cardFaturaAtual');
    const cardLimiteTexto = document.getElementById('cardLimiteTexto');
    const cardLimiteTotal = document.getElementById('cardLimiteTotal');
    const cardBarraProgresso = document.getElementById('cardBarraProgresso');

    if (cardFatura) {
        const textoFatura = formatarMoeda(faturaCartao);
        cardFatura.dataset.original = textoFatura;
        cardFatura.textContent = privacyMode ? '••••••••' : textoFatura;

        const percentualUso = limiteTotalCartao > 0
            ? Math.min(Math.round((faturaCartao / limiteTotalCartao) * 100), 100)
            : 0;

        if (cardLimiteTexto) cardLimiteTexto.textContent = `Limite utilizado (${percentualUso}%)`;
        if (cardLimiteTotal) {
            const textoLimite = `${formatarMoeda(limiteTotalCartao)} total`;
            cardLimiteTotal.dataset.original = textoLimite;
            cardLimiteTotal.textContent = privacyMode ? '••••••••' : textoLimite;
        }
        if (cardBarraProgresso) cardBarraProgresso.style.width = `${percentualUso}%`;
    }

    // Gráfico filtrado pelo mês
    const canvas = document.getElementById('cashflowChart');
    if (canvas) {
        const tema = document.documentElement.getAttribute('data-theme') || 'dark';
        const isDark = tema === 'dark';
        const ctx = canvas.getContext('2d');

        let recSemanas = [0, 0, 0, 0];
        let despSemanas = [0, 0, 0, 0];

        transacoes.forEach(t => {
            const valor = obterValorEfetivoTransacao(t);
            let dataTransacao;

            if (typeof t.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.data)) {
                const [ano, mes, dia] = t.data.split('-').map(Number);
                dataTransacao = new Date(ano, mes - 1, dia);
            } else {
                dataTransacao = new Date(t.data || Date.now());
            }

            const diaDoMes = Number.isNaN(dataTransacao.getTime())
                ? new Date().getDate()
                : dataTransacao.getDate();

            let semanaIndex = Math.floor((diaDoMes - 1) / 7);
            if (semanaIndex < 0) semanaIndex = 0;
            if (semanaIndex > 3) semanaIndex = 3;

            if (t.tipo === 'receita') recSemanas[semanaIndex] += valor;
            else if (t.tipo === 'despesa') despSemanas[semanaIndex] += valor;
        });

        if (cashflowChartInstance) {
            cashflowChartInstance.data.datasets[0].data = recSemanas;
            cashflowChartInstance.data.datasets[1].data = despSemanas;
            cashflowChartInstance.options.scales.x.ticks.color = isDark ? '#9BA8AB' : '#4A5C6A';
            cashflowChartInstance.options.scales.y.ticks.color = isDark ? '#9BA8AB' : '#4A5C6A';
            cashflowChartInstance.options.scales.y.grid.color = isDark ? 'rgba(74,92,106,0.15)' : 'rgba(74,92,106,0.1)';
            cashflowChartInstance.update();
        } else {
            cashflowChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Semana 1', 'Semana 2', 'Semana 3', 'Semana 4'],
                    datasets: [
                        { label: 'Receitas', data: recSemanas, backgroundColor: '#4ade80', borderRadius: 8 },
                        { label: 'Despesas', data: despSemanas, backgroundColor: '#f87171', borderRadius: 8 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { grid: { display: false }, ticks: { color: isDark ? '#9BA8AB' : '#4A5C6A' } },
                        y: { grid: { color: isDark ? 'rgba(74,92,106,0.15)' : 'rgba(74,92,106,0.1)' }, ticks: { color: isDark ? '#9BA8AB' : '#4A5C6A' } }
                    }
                }
            });
        }
    }

    // Caixinha / Metas
    const cardCaixinhaValor = document.getElementById('cardCaixinhaValor');
    const cardCaixinhaMeta = document.getElementById('cardCaixinhaMeta');
    const cardCaixinhaProgresso = document.getElementById('cardCaixinhaProgresso');

    let metasSalvas = [];
    try {
        const dadosBrutos = localStorage.getItem('kash_metas') || localStorage.getItem('metas') || localStorage.getItem('kash_caixinha');
        if (dadosBrutos) {
            const parsed = JSON.parse(dadosBrutos);
            metasSalvas = Array.isArray(parsed) ? parsed : [parsed];
        }
    } catch (e) { console.error(e); }

    const metaAtual = metasSalvas.length > 0 ? metasSalvas[0] : { valorAtual: 0, metaTotal: 1000, nome: 'Reserva' };
    const valorGuardado = parseFloat(metaAtual.valorAtual || metaAtual.atual || 0);
    const metaTotal = parseFloat(metaAtual.metaTotal || metaAtual.alvo || 1000);
    const nomeMeta = metaAtual.nome || metaAtual.titulo || 'Reserva';
    const percentualMeta = metaTotal > 0 ? Math.min(Math.round((valorGuardado / metaTotal) * 100), 100) : 0;

    if (cardCaixinhaValor) {
        const textoCaixinha = formatarMoeda(valorGuardado);
        cardCaixinhaValor.dataset.original = textoCaixinha;
        cardCaixinhaValor.textContent = privacyMode ? '••••••••' : textoCaixinha;
    }
    if (cardCaixinhaMeta) cardCaixinhaMeta.textContent = `Meta: ${nomeMeta} (${percentualMeta}% concluído)`;
    if (cardCaixinhaProgresso) cardCaixinhaProgresso.style.width = `${percentualMeta}%`;

    lucide.createIcons();
}

function mostrarToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}

// Modais
const modal = document.getElementById('transactionModal');
const openModalTriggers = document.querySelectorAll('.action-btn, .center-action');
const closeModalBtn = document.getElementById('closeModalBtn');
const tabButtons = document.querySelectorAll('.tab-btn');
const transTypeInput = document.getElementById('transType');
const transactionForm = document.getElementById('transactionForm');

const transDataInput = document.getElementById('transData');
if (transDataInput) transDataInput.valueAsDate = new Date();

function definirTipoTransacao(tipoDesejado) {
    tabButtons.forEach(b => {
        if (b.getAttribute('data-type') === tipoDesejado) b.classList.add('active');
        else b.classList.remove('active');
    });
    if (transTypeInput) transTypeInput.value = tipoDesejado;
}

openModalTriggers.forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        const acao = btn.getAttribute('data-action');
        if (acao === 'worth-it') {
            const worthModal = document.getElementById('worthItModal');
            if (worthModal) {
                worthModal.classList.remove('hidden');
                const worthResultBox = document.getElementById('worthResultBox');
                if (worthResultBox) worthResultBox.classList.add('hidden');
                lucide.createIcons();
            }
            return;
        }
        definirTipoTransacao(acao === 'receita' ? 'receita' : 'despesa');
        if (selectFormaPagamento) selectFormaPagamento.value = 'pix';
        atualizarVisibilidadeCartao();
        if (modal) {
            modal.classList.remove('hidden');
            lucide.createIcons();
        }
    });
});

if (closeModalBtn) closeModalBtn.addEventListener('click', () => modal.classList.add('hidden'));
if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

const worthModal = document.getElementById('worthItModal');
const closeWorthModalBtn = document.getElementById('closeWorthModalBtn');
if (closeWorthModalBtn) closeWorthModalBtn.addEventListener('click', () => worthModal.classList.add('hidden'));
if (worthModal) worthModal.addEventListener('click', (e) => { if (e.target === worthModal) worthModal.classList.add('hidden'); });

tabButtons.forEach(btn => {
    btn.addEventListener('click', () => definirTipoTransacao(btn.getAttribute('data-type')));
});

if (transactionForm) {
    transactionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const tipo = transTypeInput ? transTypeInput.value : 'despesa';
        const valor = parseFloat(document.getElementById('transValor').value);
        const descricao = document.getElementById('transDescricao').value;
        const categoria = document.getElementById('transCategoria').value;
        const formaPagamento = selectFormaPagamento ? selectFormaPagamento.value : 'pix';
        const selectCartaoId = document.getElementById('transCartaoId');
        const cartaoId = formaPagamento === 'credito' && selectCartaoId ? selectCartaoId.value : null;
        const parcelas = formaPagamento === 'credito'
            ? Math.max(1, parseInt(document.getElementById('transParcelas')?.value || '1', 10) || 1)
            : 1;
        const valorParcela = valor / parcelas;
        const dataInput = document.getElementById('transData');
        const data = (dataInput && dataInput.value) ? dataInput.value : new Date().toISOString().split('T')[0];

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
            descricao,
            categoria,
            formaPagamento,
            cartaoId,
            data
        };
        const transacoes = JSON.parse(localStorage.getItem('kash_transacoes') || '[]');
        transacoes.push(novaTransacao);
        localStorage.setItem('kash_transacoes', JSON.stringify(transacoes));

        // Atualiza o filtro para o mês da transação lançada, se existir no select
        const mesDaTransacao = data.slice(0, 7);
        const selectMes = document.getElementById('mesFiltro');
        if (selectMes && Array.from(selectMes.options).some(opt => opt.value === mesDaTransacao)) {
            selectMes.value = mesDaTransacao;
            localStorage.setItem(CHAVE_MES_FILTRO, mesDaTransacao);
        }

        mostrarToast('Transação registrada com sucesso!');
        if (modal) modal.classList.add('hidden');
        transactionForm.reset();
        if (dataInput) dataInput.valueAsDate = new Date();
        if (selectFormaPagamento) selectFormaPagamento.value = 'pix';
        atualizarVisibilidadeCartao();

        atualizarDashboardDinamico();
        lucide.createIcons();
    });
}