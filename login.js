lucide.createIcons();

// 1. Verificar sessão ativa e carregar tema salvo ao abrir a página
document.addEventListener('DOMContentLoaded', () => {
    // Se já estiver logado e tentar abrir o login ou cadastro, redireciona para o dashboard
    const tokenSalvo = localStorage.getItem('kash_token') || sessionStorage.getItem('kash_token');
    if (tokenSalvo && (window.location.pathname.includes('index.html') || window.location.pathname.endsWith('/'))) {
        mostrarToast('Sessão ativa encontrada. Entrando no GuiaKash...');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1200);
    }

    const temaSalvo = localStorage.getItem('kash_theme') || 'dark';
    aplicarTema(temaSalvo);
});

// 2. Alternância entre Modo Escuro e Modo Claro
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');

function aplicarTema(tema) {
    document.documentElement.setAttribute('data-theme', tema);
    localStorage.setItem('kash_theme', tema);
    if (themeIcon) {
        themeIcon.setAttribute('data-lucide', tema === 'dark' ? 'sun' : 'moon');
        lucide.createIcons();
    }
}

if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const temaAtual = document.documentElement.getAttribute('data-theme');
        aplicarTema(temaAtual === 'dark' ? 'light' : 'dark');
    });
}

// 3. Mostrar / Ocultar Senha em qualquer campo do sistema
document.querySelectorAll('.eye-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const input = document.getElementById(targetId);
        if (!input) return;
        
        const isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';
        btn.innerHTML = `<i data-lucide="${isPassword ? 'eye-off' : 'eye'}"></i>`;
        lucide.createIcons();
    });
});

// 4. Submissão do Formulário de Login (index.html)
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('.btn-submit');
        const email = document.getElementById('loginEmail').value;
        const senha = document.getElementById('loginSenha').value;
        const lembrar = document.getElementById('lembrar') ? document.getElementById('lembrar').checked : true;

        if (!email || !senha) {
            mostrarToast('Preencha todos os campos.');
            return;
        }

        setLoading(btn, true, 'Autenticando...');
        await new Promise(r => setTimeout(r, 900));

        // Simulação de Token JWT gerado pelo backend
        const tokenSimulado = 'kash_jwt_' + Date.now();
        if (lembrar) {
            localStorage.setItem('kash_token', tokenSimulado);
        } else {
            sessionStorage.setItem('kash_token', tokenSimulado);
        }

        mostrarToast('Acesso autorizado! Bem-vindo ao GuiaKash.');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
    });
}

// 5. Submissão do Formulário de Cadastro (cadastro.html)
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('.btn-submit');
        const nome = document.getElementById('regNome').value;
        const email = document.getElementById('regEmail').value;
        const senha = document.getElementById('regSenha').value;
        const confirma = document.getElementById('regConfirmaSenha').value;

        if (senha !== confirma) {
            mostrarToast('As senhas não coincidem. Verifique os caracteres.');
            return;
        }

        setLoading(btn, true, 'Criando conta...');
        await new Promise(r => setTimeout(r, 900));

        setLoading(btn, false, 'Finalizar Cadastro');
        mostrarToast(`Conta criada com sucesso para ${nome}! Redirecionando...`);
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1200);
    });
}

// Funções Auxiliares de Apoio
function setLoading(btn, loading, texto) {
    if (!btn) return;
    const txtSpan = btn.querySelector('.btn-text');
    if (txtSpan) txtSpan.textContent = texto;
    btn.disabled = loading;
}

function mostrarToast(mensagem) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = mensagem;
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3500);
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(() => console.log('GuiaKash PWA Registrado com sucesso!'))
      .catch(err => console.log('Erro ao registrar PWA:', err));
  });
}