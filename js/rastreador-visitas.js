
(async function () {
    // ==========================================
    // 1. CONFIGURAÇÕES
    // ==========================================

    // O token do Telegram fica guardado no Worker da Cloudflare, nunca aqui.
    const WORKER_URL = "https://cajueiro-telegram.jlucratividade.workers.dev/";

    const CACHE_KEY = "visita_geo_cache";
    const VISITOR_KEY = "visita_historico";
    const ID_KEY = "visitante_id_24h";
    const COUNT_KEY = "visitante_contador_24h";

    const DURACAO_ID = 24 * 60 * 60 * 1000;
    const DURACAO_CACHE = 6 * 60 * 60 * 1000;

    // ==========================================
    // 2. IDENTIFICADOR ALEATÓRIO
    // ==========================================

    function obterIdentificador() {

        let visitante;

        try {
            visitante = JSON.parse(
                localStorage.getItem(ID_KEY)
            );
        } catch {
            visitante = null;
        }

        if (
            visitante &&
            visitante.id &&
            visitante.expira > Date.now()
        ) {
            return visitante.id;
        }

        const novoID =
            "USR-" +
            crypto.randomUUID()
                .replace(/-/g, "")
                .substring(0, 8)
                .toUpperCase();

        localStorage.setItem(
            ID_KEY,
            JSON.stringify({
                id: novoID,
                expira: Date.now() + DURACAO_ID
            })
        );

        // Reinicia contador para o novo ID
        localStorage.setItem(COUNT_KEY, "0");

        return novoID;
    }

    const visitanteID = obterIdentificador();

    // ==========================================
    // 3. CONTADOR DE VISITAS
    // ==========================================

    let contador = Number(
        localStorage.getItem(COUNT_KEY) || 0
    );

    if (!Number.isSafeInteger(contador) || contador < 0) {
        contador = 0;
    }

    contador++;

    localStorage.setItem(
        COUNT_KEY,
        String(contador)
    );

    // ==========================================
    // 4. IDENTIFICAÇÃO DO VISITANTE
    // ==========================================

    const visitanteAnterior =
        localStorage.getItem(VISITOR_KEY) === "sim";

    const dispositivo =
        /Mobi|Android|iPhone|iPad|iPod/i.test(
            navigator.userAgent
        )
        ? "celular"
        : "computador";

    const url = window.location.href;

    // ==========================================
    // 5. LOCALIZAÇÃO COM CACHE DE 6 HORAS
    // ==========================================

    async function obterLocalizacao() {

        try {

            const cache = JSON.parse(
                localStorage.getItem(CACHE_KEY) || "null"
            );

            if (
                cache &&
                cache.expira > Date.now() &&
                cache.cidade &&
                cache.fuso
            ) {
                return cache;
            }

        } catch (erro) {
            console.warn("Cache inválido:", erro);
        }

        try {

            const resposta = await fetch(
                "https://ipwho.is/"
            );

            if (!resposta.ok) {
                throw new Error("Erro na consulta IP");
            }

            const geo = await resposta.json();

            if (!geo.success) {
                throw new Error("Localização indisponível");
            }

            const dados = {

                cidade: geo.city || "Desconhecida",

                estado:
                    geo.region_code ||
                    geo.region ||
                    "",

                pais: geo.country || "",

                fuso:
                    geo.timezone?.id ||
                    Intl.DateTimeFormat()
                        .resolvedOptions().timeZone,

                expira: Date.now() + DURACAO_CACHE

            };

            localStorage.setItem(
                CACHE_KEY,
                JSON.stringify(dados)
            );

            return dados;

        } catch (erro) {

            console.warn("Erro de localização:", erro);

            return {
                cidade: "Desconhecida",
                estado: "",
                pais: "",
                fuso: Intl.DateTimeFormat()
                    .resolvedOptions().timeZone
            };
        }
    }

    // ==========================================
    // 6. OBTER LOCALIZAÇÃO
    // ==========================================

    const geo = await obterLocalizacao();

    let localizacao = geo.cidade;

    if (geo.estado) {
        localizacao += " - " + geo.estado;
    }

    if (geo.pais) {
        localizacao += ", " + geo.pais;
    }

    // ==========================================
    // 7. DATA E HORA LOCAL
    // ==========================================

    let data;

    try {

        data = new Date().toLocaleString("pt-BR", {

            timeZone: geo.fuso,

            day: "2-digit",
            month: "2-digit",
            year: "numeric",

            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",

            hour12: false

        });

    } catch {

        data = new Date().toLocaleString("pt-BR");

    }

    // ==========================================
    // 8. MONTAR NOTIFICAÇÃO
    // ==========================================

    const mensagem =

`👀 Visita: ${url}

🆔 ID: ${visitanteID}
🔢 Visita nº: ${String(contador).padStart(2, "0")}

${visitanteAnterior
    ? "Já tinha visitado antes"
    : "Primeira visita"} • ${dispositivo}

📍 Localização: ${localizacao}

🕒 Fuso: ${geo.fuso}

${data}`;

    // ==========================================
    // 9. ENVIAR PARA O TELEGRAM
    // ==========================================

    try {

        const resposta = await fetch(
            WORKER_URL,
            {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    url: url,
                    id: visitanteID,
                    contador: contador,
                    anterior: visitanteAnterior,
                    dispositivo: dispositivo,
                    localizacao: localizacao,
                    fuso: geo.fuso,
                    data: data

                })

            }
        );

        const resultado = await resposta.json();

        if (resultado.ok) {

            localStorage.setItem(
                VISITOR_KEY,
                "sim"
            );

            console.log(
                "Visita enviada:",
                visitanteID,
                contador
            );

        } else {

            console.error(
                "Erro no envio da visita (Worker):",
                resposta.status
            );

        }

    } catch (erro) {

        console.error(
            "Falha no envio:",
            erro
        );

    }

})();