lucide.createIcons();

const METAS_INICIAIS = [
    { id: 1, titulo: 'Reserva de Emergência', alvo: 5000.00, atual: 2150.00, prazo: '2026-12-31' },
    { id: 2, titulo: 'Trocar Pneu da Moto', alvo: 450.00, atual: 300.00, prazo: '2026-06-15' }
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
    document.getElementById('themeIcon').setAttribute('data-lucide', temaSalvo === 'dark' ? 'sun' : 'moon');

    if (!localStorage.getItem('kash_metas')) {
        localStorage.setItem('kash_metas', JSON.stringify(METAS_INICIAIS));
    }

    document.getElementById('metaPrazo').valueAsDate = new Date();
    renderizarMetas();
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
    renderizarMetas();
});

function formatarMoeda(valor) {
    if (privacyMode) return '••••••••';
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function renderizarMetas() {
    const metas = JSON.parse(localStorage.getItem('kash_metas')) || [];
    const grid = document.getElementById('gridMetas');

    let totalGuardado = 0;
    let totalAlvo = 0;

    metas.forEach(m => {
        totalGuardado += Number(m.atual);
        totalAlvo += Number(m.alvo);
    });

    const progressoGeralPct = totalAlvo > 0 ? Math.min(100, Math.round((totalGuardado / totalAlvo) * 100)) : 0;

    document.getElementById('totalGuardado').textContent = formatarMoeda(totalGuardado);
    document.getElementById('totalAlvo').textContent = formatarMoeda(totalAlvo);
    document.getElementById('progressoGeral').textContent = `${progressoGeralPct}%`;

    if (metas.length === 0) {
        grid.innerHTML = `<div class="empty-state">Nenhuma caixinha criada. Clique em "Nova Caixinha" acima.</div>`;
        lucide.createIcons();
        return;
    }

    grid.innerHTML = metas.map(m => {
        const pct = Math.min(100, Math.round((m.atual / m.alvo) * 100));
        return `
            <div class="meta-card">
                <div>
                    <div class="meta-header">
                        <div class="meta-title">
                            <h4>${m.titulo}</h4>
                            <span>Prazo: ${m.prazo}</span>
                        </div>
                        <span class="badge-count">${pct}%</span>
                    </div>
                    <div class="meta-values">
                        <div class="current valor-censuravel">${formatarMoeda(Number(m.atual))}</div>
                        <div class="target">meta de ${formatarMoeda(Number(m.alvo))}</div>
                    </div>
                    <div class="meta-progress-bar">
                        <div class="meta-progress-fill" style="width: ${pct}%;"></div>
                    </div>
                </div>
                <div class="meta-actions">
                    <button class="btn-deposit" onclick="abrirModalDeposito(${m.id})">
                        <i data-lucide="plus-circle"></i> Guardar
                    </button>
                    <button class="btn-delete-meta" onclick="excluirMeta(${m.id})" title="Excluir caixinha">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    lucide.createIcons();
}

// Modal de Nova Meta
const metaModal = document.getElementById('metaModal');
document.getElementById('btnAbrirModalMeta').addEventListener('click', () => metaModal.classList.remove('hidden'));
document.getElementById('closeMetaModalBtn').addEventListener('click', () => metaModal.classList.add('hidden'));
metaModal.addEventListener('click', (e) => { if (e.target === metaModal) metaModal.classList.add('hidden'); });

document.getElementById('metaForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const novaMeta = {
        id: Date.now(),
        titulo: document.getElementById('metaTitulo').value,
        alvo: parseFloat(document.getElementById('metaAlvo').value),
        atual: 0.00,
        prazo: document.getElementById('metaPrazo').value
    };

    const metas = JSON.parse(localStorage.getItem('kash_metas')) || [];
    metas.push(novaMeta);
    localStorage.setItem('kash_metas', JSON.stringify(metas));

    metaModal.classList.add('hidden');
    e.target.reset();
    document.getElementById('metaPrazo').valueAsDate = new Date();
    renderizarMetas();
    mostrarToast('Caixinha criada com sucesso!');
});

// Modal de Depósito
const depositModal = document.getElementById('depositModal');
function abrirModalDeposito(id) {
    document.getElementById('depositMetaId').value = id;
    depositModal.classList.remove('hidden');
}
document.getElementById('closeDepositBtn').addEventListener('click', () => depositModal.classList.add('hidden'));
depositModal.addEventListener('click', (e) => { if (e.target === depositModal) depositModal.classList.add('hidden'); });

document.getElementById('depositForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = Number(document.getElementById('depositMetaId').value);
    const valorAdd = parseFloat(document.getElementById('depositValor').value);

    let metas = JSON.parse(localStorage.getItem('kash_metas')) || [];
    metas = metas.map(m => {
        if (m.id === id) m.atual = Number(m.atual) + valorAdd;
        return m;
    });

    localStorage.setItem('kash_metas', JSON.stringify(metas));
    depositModal.classList.add('hidden');
    e.target.reset();
    renderizarMetas();
    mostrarToast('Valor guardado com sucesso na caixinha!');
});

function excluirMeta(id) {
    let metas = JSON.parse(localStorage.getItem('kash_metas')) || [];
    metas = metas.filter(m => m.id !== id);
    localStorage.setItem('kash_metas', JSON.stringify(metas));
    renderizarMetas();
    mostrarToast('Caixinha removida.');
}

// Modal de Transação (dock central)
const transModal = document.getElementById('transactionModal');
document.getElementById('btnAbrirModalTransMeta').addEventListener('click', (e) => {
    e.preventDefault();
    transModal.classList.remove('hidden');
});
document.getElementById('closeModalBtn').addEventListener('click', () => transModal.classList.add('hidden'));
document.getElementById('transactionForm').addEventListener('submit', (e) => {
    e.preventDefault();
    transModal.classList.add('hidden');
    e.target.reset();
    mostrarToast('Transação registrada no GuiaKash!');
});

function mostrarToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}