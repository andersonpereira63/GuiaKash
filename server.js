require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// Conexão com o Banco de Dados MySQL
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect(err => {
    if (err) {
        console.error('❌ Erro ao conectar no MySQL:', err);
    } else {
        console.log('✅ Conectado ao banco de dados MySQL (kash_db) com sucesso!');
    }
});

// Rota de Teste da API
app.get('/api/status', (req, res) => {
    res.json({ status: 'OK', message: 'Kash API rodando a todo vapor!' });
});

// ==========================================
// ROTAS DE AUTENTICAÇÃO
// ==========================================

// 1. Cadastro de Usuário
app.post('/api/auth/register', async (req, res) => {
    const { nome, email, senha } = req.body;

    if (!nome || !email || !senha) {
        return res.status(400).json({ error: 'Preencha todos os campos obrigatórios.' });
    }

    try {
        // Verificar se o e-mail já existe
        db.query('SELECT * FROM usuarios WHERE email = ?', [email], async (err, results) => {
            if (results.length > 0) {
                return res.status(400).json({ error: 'Este e-mail já está cadastrado.' });
            }

            // Criptografar a senha
            const salt = await bcrypt.genSalt(10);
            const senhaHash = await bcrypt.hash(senha, salt);

            // Inserir usuário no banco
            db.query(
                'INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)',
                [nome, email, senhaHash],
                (err, result) => {
                    if (err) {
                        return res.status(500).json({ error: 'Erro ao cadastrar usuário no banco.' });
                    }
                    res.status(201).json({ message: 'Conta criada com sucesso!' });
                }
            );
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro interno no servidor.' });
    }
});

// 2. Login de Usuário
app.post('/api/auth/login', (req, res) => {
    const { email, senha } = req.body;

    if (!email || !senha) {
        return res.status(400).json({ error: 'Informe e-mail e senha.' });
    }

    db.query('SELECT * FROM usuarios WHERE email = ?', [email], async (err, results) => {
        if (err || results.length === 0) {
            return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        }

        const usuario = results.logins || results[0];

        // Comparar senha criptografada
        const senhaCorreta = await bcrypt.compare(senha, usuario.senha);
        if (!senhaCorreta) {
            return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        }

        // Gerar Token JWT
        const token = jwt.sign(
            { id: usuario.id, email: usuario.email, nome: usuario.nome },
            process.env.JWT_SECRET || 'secret_fallback',
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Login realizado com sucesso!',
            token,
            usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email }
        });
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
});