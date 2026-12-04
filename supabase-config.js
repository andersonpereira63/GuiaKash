(function () {
    const RAW_SUPABASE_URL = "https://iekvgfbxzhxnjnfoxxrx.supabase.co/rest/v1/";
    const SUPABASE_URL = RAW_SUPABASE_URL.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_yEN19zKeFq-3BoQL0Qd2iA_QYLw_7Nt";

    window.GUIAKASH_SUPABASE_CONFIG = {
        url: SUPABASE_URL,
        publishableKey: SUPABASE_PUBLISHABLE_KEY
    };

    let client = null;

    function getClient() {
        if (client) return client;
        if (window.supabase && typeof window.supabase.createClient === "function") {
            client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true
                }
            });
            return client;
        }
        return null;
    }

    async function getCurrentUser() {
        const sb = getClient();
        if (!sb) return null;
        const { data, error } = await sb.auth.getUser();
        if (error || !data || !data.user) return null;
        return data.user;
    }

    async function signUpUsuario({ nome, email, senha }) {
        const sb = getClient();
        if (!sb) throw new Error("SDK do Supabase não carregado.");

        const emailLimpo = String(email || "").trim().toLowerCase();
        const nomeLimpo = String(nome || "").trim();

        const { data, error } = await sb.auth.signUp({
            email: emailLimpo,
            password: senha,
            options: {
                data: { nome: nomeLimpo }
            }
        });

        if (error) throw error;

        if (data && data.user) {
            await sb.from("usuarios").upsert({
                id: data.user.id,
                nome: nomeLimpo || emailLimpo.split("@")[0],
                email: emailLimpo,
                ultimo_login: new Date().toISOString(),
                atualizado_em: new Date().toISOString()
            }, { onConflict: "id" });
        }

        return data;
    }

    async function signInUsuario({ email, senha, manterConectado = true }) {
        const sb = getClient();
        if (!sb) throw new Error("SDK do Supabase não carregado.");

        const emailLimpo = String(email || "").trim().toLowerCase();

        const { data, error } = await sb.auth.signInWithPassword({
            email: emailLimpo,
            password: senha
        });

        if (error) throw error;

        if (data && data.user) {
            await sb.from("usuarios").upsert({
                id: data.user.id,
                nome: data.user.user_metadata?.nome || emailLimpo.split("@")[0],
                email: emailLimpo,
                manter_conectado: Boolean(manterConectado),
                ultimo_login: new Date().toISOString(),
                atualizado_em: new Date().toISOString()
            }, { onConflict: "id" });
        }

        return data;
    }

    async function signOutUsuario() {
        const sb = getClient();
        if (!sb) return;
        const { error } = await sb.auth.signOut();
        if (error) throw error;
    }

    async function enviarRecuperacaoSenha(email, redirectTo) {
        const sb = getClient();
        if (!sb) throw new Error("SDK do Supabase não carregado.");

        const { data, error } = await sb.auth.resetPasswordForEmail(
            String(email || "").trim().toLowerCase(),
            { redirectTo: redirectTo || window.location.origin + "/recuperar.html" }
        );
        if (error) throw error;
        return data;
    }

    async function atualizarNovaSenha(novaSenha) {
        const sb = getClient();
        if (!sb) throw new Error("SDK do Supabase não carregado.");

        const { data, error } = await sb.auth.updateUser({ password: novaSenha });
        if (error) throw error;
        return data;
    }

    async function salvarPreferenciasUsuario(preferencias = {}) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const payload = {
            id: user.id,
            email: user.email,
            atualizado_em: new Date().toISOString()
        };

        if (preferencias.nome !== undefined) payload.nome = preferencias.nome;
        if (preferencias.tema_preferido !== undefined) payload.tema_preferido = preferencias.tema_preferido;
        if (preferencias.mes_filtro !== undefined) payload.mes_filtro = preferencias.mes_filtro;
        if (preferencias.manter_conectado !== undefined) payload.manter_conectado = preferencias.manter_conectado;
        if (preferencias.modo_privacidade !== undefined) payload.modo_privacidade = preferencias.modo_privacidade;

        const { data, error } = await sb
            .from("usuarios")
            .upsert(payload, { onConflict: "id" })
            .select()
            .single();

        if (error) throw error;
        return data;
    }

    async function carregarDadosUsuario() {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const [perfilRes, cartoesRes, transacoesRes, metasRes] = await Promise.all([
            sb.from("usuarios").select("*").eq("id", user.id).maybeSingle(),
            sb.from("cartoes").select("*").eq("user_id", user.id).order("criado_em", { ascending: false }),
            sb.from("transacoes").select("*").eq("user_id", user.id).order("data", { ascending: false }),
            sb.from("metas").select("*").eq("user_id", user.id).order("criado_em", { ascending: false })
        ]);

        if (perfilRes.error) throw perfilRes.error;
        if (cartoesRes.error) throw cartoesRes.error;
        if (transacoesRes.error) throw transacoesRes.error;
        if (metasRes.error) throw metasRes.error;

        return {
            user,
            perfil: perfilRes.data || null,
            cartoes: cartoesRes.data || [],
            transacoes: transacoesRes.data || [],
            metas: metasRes.data || []
        };
    }

    async function salvarCartao(cartao) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const payload = {
            id: Number(cartao.id || Date.now()),
            user_id: user.id,
            nome: String(cartao.nome || "").trim(),
            limite: Number(cartao.limite || 0),
            atual: Number(cartao.atual || 0),
            fechamento: Number(cartao.fechamento || 1),
            vencimento: Number(cartao.vencimento || 10),
            cor: String(cartao.cor || "#1e293b"),
            atualizado_em: new Date().toISOString()
        };

        const { data, error } = await sb
            .from("cartoes")
            .upsert(payload, { onConflict: "id" })
            .select()
            .single();

        if (error) throw error;
        return data;
    }

    async function excluirCartao(id) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const { error } = await sb
            .from("cartoes")
            .delete()
            .eq("id", Number(id))
            .eq("user_id", user.id);

        if (error) throw error;
        return true;
    }

    async function salvarTransacao(tx) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const parcelas = Math.max(1, Number(tx.parcelas || 1));
        const valorTotal = Number(tx.valorTotal ?? tx.valor_total ?? tx.valor ?? 0);
        const valorParcela = Number(tx.valorParcela ?? tx.valor_parcela ?? (valorTotal / parcelas));
        const valorAtual = Number(tx.valor ?? valorParcela);

        const payload = {
            id: Number(tx.id || Date.now()),
            user_id: user.id,
            tipo: tx.tipo === "receita" ? "receita" : "despesa",
            valor: valorAtual,
            valor_total: valorTotal,
            parcelas: parcelas,
            parcelas_pagas: Math.max(0, Number(tx.parcelasPagas ?? tx.parcelas_pagas ?? 0)),
            valor_parcela: valorParcela,
            quitada: Boolean(tx.quitada),
            descricao: String(tx.descricao || "").trim(),
            categoria: String(tx.categoria || "Outros").trim(),
            forma_pagamento: String(tx.formaPagamento ?? tx.forma_pagamento ?? "pix").toLowerCase(),
            cartao_id: (tx.cartaoId ?? tx.cartao_id) ? String(tx.cartaoId ?? tx.cartao_id) : null,
            data: String(tx.data || new Date().toISOString().slice(0, 10)),
            atualizado_em: new Date().toISOString()
        };

        const { data, error } = await sb
            .from("transacoes")
            .upsert(payload, { onConflict: "id" })
            .select()
            .single();

        if (error) throw error;
        return data;
    }

    async function excluirTransacao(id) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const { error } = await sb
            .from("transacoes")
            .delete()
            .eq("id", Number(id))
            .eq("user_id", user.id);

        if (error) throw error;
        return true;
    }

    async function salvarMeta(meta) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const payload = {
            id: Number(meta.id || Date.now()),
            user_id: user.id,
            titulo: String(meta.titulo ?? meta.nome ?? "").trim(),
            alvo: Number(meta.alvo ?? meta.meta_total ?? meta.metaTotal ?? 0),
            atual: Number(meta.atual ?? meta.valor_atual ?? meta.valorAtual ?? 0),
            prazo: meta.prazo || null,
            atualizado_em: new Date().toISOString()
        };

        const { data, error } = await sb
            .from("metas")
            .upsert(payload, { onConflict: "id" })
            .select()
            .single();

        if (error) throw error;
        return data;
    }

    async function excluirMeta(id) {
        const sb = getClient();
        const user = await getCurrentUser();
        if (!sb || !user) return null;

        const { error } = await sb
            .from("metas")
            .delete()
            .eq("id", Number(id))
            .eq("user_id", user.id);

        if (error) throw error;
        return true;
    }

    window.GuiaKashSupabase = {
        getClient,
        getCurrentUser,
        signUpUsuario,
        signInUsuario,
        signOutUsuario,
        enviarRecuperacaoSenha,
        atualizarNovaSenha,
        salvarPreferenciasUsuario,
        carregarDadosUsuario,
        salvarCartao,
        excluirCartao,
        salvarTransacao,
        excluirTransacao,
        salvarMeta,
        excluirMeta
    };
})();