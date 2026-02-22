// ==========================================
// 1. ESTADO GLOBAL E CONFIGURAÇÕES
// ==========================================
let db = JSON.parse(localStorage.getItem('legisDB')) || { pastas: [] };
let pastaAtivaIdx = null;
let cardAtivoRef = null;
let idCardEmEdicao = null;

// Variáveis de Jogo
let wordsData = [];
let indicesOcultosTotais = []; // Acumula todas as palavras escondidas
let indiceDigitacaoAtual = 0;  // Qual palavra oculta o utilizador está a digitar na rodada atual
let indicesPalavrasUteis = [];
let listaErros = new Set();
let modoFinalAtivo = false; 
let cicloFinal = 0; 
let indicePalavraEsperadaNoModoFinal = 0;
let maxCiclosDestaSessao = 1;
let multiplicadorErosao = 1; // Padrão: 1x

// Estatísticas
let totalAcertos = 0;
let totalErros = 0;
let segundosCardAtual = 0;
let cronometroInterval = null;

const stopWords = ["a", "o", "as", "os", "de", "do", "da", "dos", "das", "e", "em", "um", "uma", "uns", "umas", "com", "por", "para", "que", "se", "no", "na", "nos", "nas", "ao", "aos", "pelo", "pela", "pelos", "pelas", "ou", "é", "são", "foi", "nao", "não"];

// ==========================================
// 2. UTILITÁRIOS E DADOS
// ==========================================
function normalizar(str) {
    if (!str) return "";
    return str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.,\/#!$%\^&\*;:{}=\_~()]/g, "").trim();
}

function salvarDB() { 
    localStorage.setItem('legisDB', JSON.stringify(db)); 
}

function formatarTempo(s) {
    const min = Math.floor(s / 60).toString().padStart(2, '0');
    const seg = (s % 60).toString().padStart(2, '0');
    return `${min}:${seg}`;
}

function getDadosDecaimento(card) {
    const duracaoPorNivel = { 10: 20, 9: 19, 8: 18, 7: 17, 6: 16, 5: 15, 4: 14, 3: 13, 2: 12, 1: 11 };
    const nivelSalvo = Math.min(10, Math.max(0, card.nivel || 0));
    if (!card.ultimoEstudo) return { nivelInt: 0, msParaQueda: 0 };

    const agora = Date.now();
    let tempoRestante = (agora - card.ultimoEstudo) / (1000 * 60 * 60);
    let nivelAtual = nivelSalvo;
    let msParaQueda = 0;

    while (nivelAtual > 0) {
        const duracao = duracaoPorNivel[nivelAtual];
        if (tempoRestante < duracao) {
            msParaQueda = (duracao - tempoRestante) * 3600000;
            break; 
        }
        tempoRestante -= duracao;
        nivelAtual--;
    }
    return { nivelInt: nivelAtual, msParaQueda };
}

// ==========================================
// 3. LÓGICA DE TREINO (ENGINE - CORRIGIDA)
// ==========================================
function prepararTreino(text) {
    indicesOcultosTotais = []; 
    indiceDigitacaoAtual = 0;
    indicesPalavrasUteis = [];
    modoFinalAtivo = false; 
    cicloFinal = 0;
    
    wordsData = text.split(/\s+/).filter(w => w.trim() !== "").map((word, index) => {
        const clean = normalizar(word);
        if (!stopWords.includes(clean)) indicesPalavrasUteis.push(index);
        return { original: word, clean: clean, isConnector: stopWords.includes(clean), reveladaNoCiclo: false };
    });
    
    maxCiclosDestaSessao = (getDadosDecaimento(cardAtivoRef).nivelInt >= 8) ? 1 : 3;
    proximaRodadaErosao();
}

function proximaRodadaErosao() {
    let disponiveis = indicesPalavrasUteis.filter(i => !indicesOcultosTotais.includes(i));
    
    if (disponiveis.length > 0) {
        // Esconde N novas palavras baseado no botão escolhido (1x, 2x, etc)
        for (let i = 0; i < multiplicadorErosao; i++) {
            if (disponiveis.length === 0) break;
            const rnd = Math.floor(Math.random() * disponiveis.length);
            indicesOcultosTotais.push(disponiveis[rnd]);
            disponiveis.splice(rnd, 1);
        }
        
        // Ordena para que o utilizador digite sempre na ordem do texto
        indicesOcultosTotais.sort((a, b) => a - b);
        
        // Repõe o ponteiro de digitação para o início das palavras ocultas desta rodada
        indiceDigitacaoAtual = 0; 
        
        document.getElementById('infoBadge').innerText = `Ocultas: ${indicesOcultosTotais.length}/${indicesPalavrasUteis.length}`;
        
        if(typeof renderizarTexto === 'function') renderizarTexto(); 
        if(typeof atualizarBarraProgresso === 'function') atualizarBarraProgresso();
    } else {
        iniciarModoFinal();
    }
}

function iniciarModoFinal() {
    modoFinalAtivo = true; cicloFinal++; indicePalavraEsperadaNoModoFinal = 0;
    wordsData.forEach(w => w.reveladaNoCiclo = false);
    document.getElementById('faseStatus').innerText = `Consolidação (${cicloFinal}/${maxCiclosDestaSessao})`;
    document.getElementById('infoBadge').innerText = "MODO CEGO";
    
    if(typeof renderizarTexto === 'function') renderizarTexto(); 
    if(typeof atualizarBarraProgresso === 'function') atualizarBarraProgresso();
}

function checkInput(inputEl) {
    const val = normalizar(inputEl.value);
    if (!val) return;
    
    if (modoFinalAtivo) {
        const target = wordsData[indicePalavraEsperadaNoModoFinal];
        if (val === target.clean) {
            totalAcertos++; target.reveladaNoCiclo = true; indicePalavraEsperadaNoModoFinal++;
            inputEl.value = ""; 
            if(typeof renderizarTexto === 'function') renderizarTexto(); 
            if(typeof atualizarBarraProgresso === 'function') atualizarBarraProgresso();
            
            if (indicePalavraEsperadaNoModoFinal >= wordsData.length) {
                if (cicloFinal < maxCiclosDestaSessao) setTimeout(iniciarModoFinal, 50);
                else finalizarSessaoCard();
            }
        }
    } else {
        // Lógica de Erosão Cumulativa
        const targetIdx = indicesOcultosTotais[indiceDigitacaoAtual];
        const target = wordsData[targetIdx];
        
        if (val === target.clean) {
            totalAcertos++; 
            indiceDigitacaoAtual++; // Avança para a próxima palavra oculta da rodada
            inputEl.value = ""; 
            
            if(typeof renderizarTexto === 'function') renderizarTexto(); 
            if(typeof atualizarBarraProgresso === 'function') atualizarBarraProgresso();
            
            // Se já digitou todas as ocultas desta rodada, avança para a próxima (que terá mais palavras)
            if (indiceDigitacaoAtual >= indicesOcultosTotais.length) {
                setTimeout(proximaRodadaErosao, 100);
            }
        }
    }
    if(typeof atualizarWinrate === 'function') atualizarWinrate();
}

// ==========================================
// 4. BACKUP E EXPORTAÇÃO
// ==========================================
function exportarBackup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], {type : 'application/json'}));
    a.download = 'backup_legismemoria.json'; a.click();
}

function triggerImport() { document.getElementById('fileInput').click(); }
function importarBackup(input) {
    const r = new FileReader();
    r.onload = (e) => { 
        try { 
            db = JSON.parse(e.target.result); 
            salvarDB(); 
            location.reload(); 
        } catch(err) { 
            alert("Ficheiro Inválido."); 
        } 
    };
    r.readAsText(input.files[0]);
}