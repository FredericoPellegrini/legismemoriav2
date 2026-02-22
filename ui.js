// Variáveis de Gráficos
let chartDist = null;
let chartBar = null;

// ==========================================
// FUNÇÃO NOVA: FORMATAR TEMPO DE QUEDA
// ==========================================
function formatarTempoQueda(ms) {
    if (ms <= 0) return "Caiu/Zerado";
    const horas = Math.floor(ms / (1000 * 60 * 60));
    const minutos = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    
    if (horas >= 24) {
        const dias = Math.floor(horas / 24);
        const horasRestantes = horas % 24;
        return `${dias}d ${horasRestantes}h`;
    }
    if (horas > 0) return `${horas}h ${minutos}m`;
    return `${minutos}m`;
}

// ==========================================
// 1. TEMA E NAVEGAÇÃO
// ==========================================
function carregarTema() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') document.documentElement.classList.add('dark');
}

function alternarTema() {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    atualizarDashboard(); 
}

function esconderTodasTelas() {
    document.getElementById('dashboardArea').classList.add('hidden');
    document.getElementById('setupArea').classList.add('hidden');
    document.getElementById('trainingArea').classList.add('hidden');
}

function voltarAoDashboard() {
    esconderTodasTelas();
    document.getElementById('dashboardArea').classList.remove('hidden');
    idCardEmEdicao = null;
    atualizarDashboard();
}

function mostrarSetup(editando = false) {
    esconderTodasTelas();
    document.getElementById('setupArea').classList.remove('hidden');
    if (!editando) {
        document.getElementById('setupTitle').innerText = "Novo Registro";
        document.getElementById('cardTitle').value = "";
        document.getElementById('rawText').value = "";
    }
}

// ==========================================
// 2. INTERFACE CRUD (Com Sidebar Corrigida)
// ==========================================
function criarPasta() {
    const nome = document.getElementById('novaPastaNome').value.trim();
    if (!nome) return;
    db.pastas.push({ nome: nome, cards: [] });
    salvarDB();
    document.getElementById('novaPastaNome').value = "";
    selecionarPasta(db.pastas.length - 1);
}

function renderizarPastas() {
    const lista = document.getElementById('listaPastas');
    if(!lista) return;
    lista.innerHTML = db.pastas.map((p, idx) => {
        const isActive = pastaAtivaIdx === idx;
        const textClass = isActive ? 'text-primary dark:text-electric-teal font-bold' : 'text-slate-600 dark:text-silver';
        
        // Renderiza os cartões dentro da Sidebar se a pasta estiver aberta
        let cardsHtml = '';
        if (isActive && p.cards.length > 0) {
            cardsHtml = `<div class="flex flex-col mt-1 mb-3 space-y-1">` + 
                p.cards.map(c => `
                    <div onclick="carregarCard(${c.id})" class="ml-8 pl-3 py-1.5 border-l-2 border-slate-100 dark:border-border-thin text-xs text-slate-500 hover:text-primary hover:border-primary dark:hover:text-electric-teal dark:hover:border-electric-teal cursor-pointer transition-colors truncate">
                        ${c.titulo}
                    </div>
                `).join('') + 
            `</div>`;
        }

        return `
        <div class="flex flex-col mb-1 ${isActive ? 'bg-slate-50 dark:bg-white/5 border-l-4 border-primary dark:border-electric-teal' : 'border-l-4 border-transparent'}">
            <div onclick="selecionarPasta(${idx})" class="group flex items-center justify-between px-4 py-3 cursor-pointer">
                <div class="flex items-center gap-3 truncate">
                    <span class="material-symbols-outlined text-[18px] ${textClass}">${isActive ? 'folder_open' : 'folder'}</span>
                    <span class="text-sm truncate ${textClass}">${p.nome}</span>
                </div>
                <div class="flex gap-1 ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}">
                    <button onclick="event.stopPropagation(); editarPasta(${idx})" class="text-xs p-1">✎</button>
                    <button onclick="event.stopPropagation(); excluirPasta(${idx})" class="text-xs p-1">✕</button>
                </div>
            </div>
            ${cardsHtml}
        </div>`;
    }).join('');
}

function selecionarPasta(idx) {
    pastaAtivaIdx = (pastaAtivaIdx === idx) ? null : idx;
    if (pastaAtivaIdx !== null) {
        document.getElementById('tituloPastaAtiva').innerText = db.pastas[idx].nome;
        document.getElementById('folderIndicator').innerText = db.pastas[idx].nome;
        document.getElementById('btnNovoCard').classList.remove('hidden');
    } else {
        document.getElementById('tituloPastaAtiva').innerText = "Selecione";
        document.getElementById('folderIndicator').innerText = "Selecione uma pasta";
        document.getElementById('btnNovoCard').classList.add('hidden');
    }
    renderizarPastas(); renderizarCards(); atualizarDashboard();
}

function renderizarCards() {
    const lista = document.getElementById('listaCards');
    if (pastaAtivaIdx === null || !lista) { if(lista) lista.innerHTML = ""; return; }
    const cards = db.pastas[pastaAtivaIdx].cards;
    if (cards.length === 0) { lista.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm italic">Pasta vazia. Clique em "Novo Card".</div>'; return; }

    lista.innerHTML = `
    <table class="w-full text-left">
        <tbody class="divide-y divide-slate-100 dark:divide-border-thin">
            ${cards.map(c => {
                const d = getDadosDecaimento(c);
                let color = d.nivelInt >= 8 ? 'bg-emerald-500' : (d.nivelInt >= 4 ? 'bg-safety-orange' : 'bg-vivid-crimson');
                return `
                <tr class="hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer" onclick="carregarCard(${c.id})">
                    <td class="px-6 py-4 font-bold text-sm text-slate-800 dark:text-off-white">${c.titulo}</td>
                    <td class="px-6 py-4 text-center">
                        <div class="flex flex-col items-center justify-center gap-1">
                            <div class="flex items-center gap-2">
                                <div class="w-12 h-1 bg-slate-200 dark:bg-border-thin rounded-full"><div class="h-full ${color}" style="width:${d.nivelInt*10}%"></div></div>
                                <span class="text-[10px] font-bold text-slate-500">${d.nivelInt}/10</span>
                            </div>
                            <span class="text-[8px] text-slate-400 uppercase tracking-wider font-bold">⬇ Cai em: ${formatarTempoQueda(d.msParaQueda)}</span>
                        </div>
                    </td>
                    <td class="px-6 py-4 text-right">
                        <button onclick="event.stopPropagation(); editarCard(${c.id})" class="text-slate-400 hover:text-primary mx-1">✎</button>
                        <button onclick="event.stopPropagation(); excluirCard(${c.id})" class="text-slate-400 hover:text-vivid-crimson mx-1">✕</button>
                    </td>
                </tr>`;
            }).join('')}
        </tbody>
    </table>`;
}

function salvarCard() {
    const t = document.getElementById('cardTitle').value.trim();
    const txt = document.getElementById('rawText').value.trim();
    if (!t || !txt) return alert("Preencha todos os campos.");
    const cards = db.pastas[pastaAtivaIdx].cards;
    if (idCardEmEdicao) {
        const c = cards.find(x => x.id === idCardEmEdicao);
        if (c) { c.titulo = t; c.texto = txt; c.nivel = 0; c.ultimoEstudo = null; }
    } else {
        cards.push({ id: Date.now(), titulo: t, texto: txt, nivel: 0, ultimoEstudo: null, winrate: 100, tempoEstudo: 0 });
    }
    salvarDB(); 
    renderizarCards(); 
    renderizarPastas(); // Atualiza a sidebar também
    voltarAoDashboard();
}

function editarCard(id) {
    const c = db.pastas[pastaAtivaIdx].cards.find(x => x.id === id);
    if (!c) return;
    mostrarSetup(true);
    idCardEmEdicao = id;
    document.getElementById('setupTitle').innerText = "Editar Registro";
    document.getElementById('cardTitle').value = c.titulo;
    document.getElementById('rawText').value = c.texto;
}

function excluirCard(id) {
    if (confirm("Excluir registo?")) {
        db.pastas[pastaAtivaIdx].cards = db.pastas[pastaAtivaIdx].cards.filter(c => c.id !== id);
        salvarDB(); renderizarCards(); renderizarPastas(); atualizarDashboard();
    }
}

function editarPasta(idx) {
    const n = prompt("Mudar nome:", db.pastas[idx].nome);
    if (n && n.trim()) { db.pastas[idx].nome = n.trim(); salvarDB(); renderizarPastas(); }
}

function excluirPasta(idx) {
    if (confirm("Excluir coleção?")) { db.pastas.splice(idx, 1); pastaAtivaIdx = null; salvarDB(); renderizarPastas(); renderizarCards(); atualizarDashboard(); }
}

// ==========================================
// 3. DASHBOARD E GRÁFICOS
// ==========================================
function atualizarDashboard() {
    let nCritico = 0, nAtencao = 0, nSeguro = 0, tempoTotalSeg = 0;
    const dadosPastas = [];
    db.pastas.forEach(p => {
        let soma = 0;
        p.cards.forEach(c => {
            const d = getDadosDecaimento(c); tempoTotalSeg += (c.tempoEstudo || 0);
            if (d.nivelInt < 4) nCritico++; else if (d.nivelInt < 8) nAtencao++; else nSeguro++;
            soma += d.nivelInt;
        });
        dadosPastas.push({ nome: p.nome, media: p.cards.length ? (soma / p.cards.length).toFixed(1) : 0 });
    });
    if(document.getElementById('kpiCriticos')) document.getElementById('kpiCriticos').innerText = nCritico;
    if(document.getElementById('kpiAtencao')) document.getElementById('kpiAtencao').innerText = nAtencao;
    if(document.getElementById('kpiSeguros')) document.getElementById('kpiSeguros').innerText = nSeguro;
    if(document.getElementById('dashTempoTotal')) document.getElementById('dashTempoTotal').innerText = formatarTempo(tempoTotalSeg);
    renderizarListaDecaimento();
    renderizarGraficos(nCritico, nAtencao, nSeguro, dadosPastas);
}

function renderizarListaDecaimento() {
    const lista = [];
    db.pastas.forEach(p => p.cards.forEach(c => {
        const d = getDadosDecaimento(c);
        lista.push({ id: c.id, titulo: c.titulo, pasta: p.nome, nivelInt: d.nivelInt, msParaQueda: d.msParaQueda });
    }));
    lista.sort((a,b) => a.nivelInt - b.nivelInt || a.msParaQueda - b.msParaQueda);
    
    const container = document.getElementById('dashDecaimento');
    if(!container) return;
    
    container.innerHTML = lista.slice(0, 8).map(item => `
        <div class="p-3 border border-slate-100 dark:border-border-thin rounded-lg bg-slate-50 dark:bg-white/5 cursor-pointer hover:bg-slate-100 dark:hover:bg-border-thin transition-colors" onclick="carregarCard(${item.id})">
            <div class="flex justify-between items-center">
                <span class="text-[11px] font-bold dark:text-off-white truncate w-32">${item.titulo}</span>
                <div class="text-right">
                    <span class="text-[10px] font-black block text-slate-700 dark:text-slate-200">${item.nivelInt}/10</span>
                    <span class="text-[9px] text-primary dark:text-electric-teal block font-bold mt-0.5">${formatarTempoQueda(item.msParaQueda)}</span>
                </div>
            </div>
        </div>`).join('') || '<div class="text-center text-slate-400 text-[10px] py-4">Tudo sincronizado.</div>';
}

function renderizarGraficos(crit, atenc, seg, pastas) {
    const isDark = document.documentElement.classList.contains('dark');
    const ctx1 = document.getElementById('chartDistribuicao');
    if (ctx1) {
        if (chartDist) chartDist.destroy();
        chartDist = new Chart(ctx1, { type: 'doughnut', data: { labels: ['Crítico', 'Atenção', 'Seguro'], datasets: [{ data: [crit, atenc, seg], backgroundColor: isDark ? ['#FF003D', '#FF6B00', '#00F5FF'] : ['#ef4444', '#f59e0b', '#10b981'], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, cutout: '80%' } });
    }
    const ctx2 = document.getElementById('chartBarras');
    if (ctx2) {
        if (chartBar) chartBar.destroy();
        chartBar = new Chart(ctx2, { type: 'bar', data: { labels: pastas.map(p => p.nome), datasets: [{ data: pastas.map(p => p.media), backgroundColor: isDark ? '#00F5FF' : '#007180', borderRadius: 4 }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { max: 10, display: false }, x: { display: false } }, plugins: { legend: { display: false } } } });
    }
}

// ==========================================
// 4. INTERFACE DE TREINO E ANIMAÇÕES
// ==========================================
function carregarCard(id) {
    let card = null;
    db.pastas.forEach((p, idx) => { const c = p.cards.find(x => x.id === id); if(c) { card = c; pastaAtivaIdx = idx; } });
    if(!card) return;
    cardAtivoRef = card;
    
    esconderTodasTelas();
    document.getElementById('trainingArea').classList.remove('hidden');
    document.getElementById('tituloCardAtivo').innerText = card.titulo;
    document.getElementById('nivelFixacao').innerText = `${getDadosDecaimento(card).nivelInt}/10`;
    
    totalAcertos = 0; totalErros = 0;
    atualizarWinrate(); 
    iniciarCronometro();
    prepararTreino(card.texto);
}

function renderizarTexto() {
    const display = document.getElementById('textDisplay');
    if(!display) return;
    display.innerHTML = wordsData.map((obj, idx) => {
        if (modoFinalAtivo) {
            if (obj.reveladaNoCiclo) return `<span class="word is-correct">${obj.original}</span>`;
            const isTarget = idx === indicePalavraEsperadaNoModoFinal;
            return `<span class="word final-hidden ${isTarget ? 'target-blank' : ''}"></span>`;
        } else {
            if (obj.isConnector) return `<span class="word connector">${obj.original}</span>`;
            
            // Verifica a posição da palavra na lógica cumulativa
            const ocultaIndex = indicesOcultosTotais.indexOf(idx);
            
            if (ocultaIndex !== -1) {
                if (ocultaIndex < indiceDigitacaoAtual) {
                    // Já foi digitada corretamente nesta rodada (fica verde)
                    return `<span class="word is-correct">${obj.original}</span>`;
                } else if (ocultaIndex === indiceDigitacaoAtual) {
                    // É o alvo atual a ser digitado (destaque com animação/linha diferente)
                    return `<span class="word hidden-word target-blank" id="word-${idx}"></span>`;
                } else {
                    // Está oculta e a aguardar a sua vez nesta rodada
                    return `<span class="word hidden-word" id="word-${idx}"></span>`;
                }
            }
            
            // Palavras normais visíveis
            return `<span class="word">${obj.original}</span>`;
        }
    }).join('');
}

function atualizarBarraProgresso() {
    let pct = 0;
    if (modoFinalAtivo) {
        const porCiclo = 100 / maxCiclosDestaSessao; 
        pct = ((cicloFinal - 1) * porCiclo) + ((indicePalavraEsperadaNoModoFinal / wordsData.length) * porCiclo);
    } else if(indicesPalavrasUteis.length > 0) {
        pct = (indicesOcultosTotais.length / indicesPalavrasUteis.length) * 100;
    }
    const bar = document.getElementById('progressBarEstudo');
    if(bar) bar.style.width = `${Math.min(100, pct)}%`;
    if(document.getElementById('labelProgresso')) document.getElementById('labelProgresso').innerText = `${Math.floor(Math.min(100, pct))}%`;
}

function setIntensidade(n, btn) {
    multiplicadorErosao = n;
    document.querySelectorAll('.int-btn').forEach(b => b.classList.remove('active-int'));
    btn.classList.add('active-int');
    // O botão apenas prepara o multiplicador para a PRÓXIMA rodada puxar mais palavras.
}

function iniciarCronometro() {
    clearInterval(cronometroInterval); segundosCardAtual = 0;
    cronometroInterval = setInterval(() => { 
        segundosCardAtual++; 
        if(document.getElementById('cronometroDisplay')) {
            document.getElementById('cronometroDisplay').innerText = formatarTempo(segundosCardAtual); 
        }
    }, 1000);
}

function atualizarWinrate() {
    const total = totalAcertos + totalErros;
    const perc = total === 0 ? 100 : Math.round((totalAcertos / total) * 100);
    const display = document.getElementById('winratePerc');
    if(display) { 
        display.innerText = `${perc}%`; 
        display.className = perc < 60 ? "text-xl font-heading font-bold text-vivid-crimson" : "text-xl font-heading font-bold text-emerald-500"; 
    }
}

function usarDica() { 
    totalErros += 5; 
    atualizarWinrate(); 
    document.getElementById('fullTextHint').innerText = cardAtivoRef.texto; 
    document.getElementById('hintModal').classList.remove('hidden'); 
}

function fecharModalDica() { 
    document.getElementById('hintModal').classList.add('hidden'); 
}

function estouPronto() { 
    fecharModalDica(); 
    prepararTreino(cardAtivoRef.texto); 
}

function finalizarSessaoCard() {
    clearInterval(cronometroInterval);
    cardAtivoRef.nivel = 10; cardAtivoRef.ultimoEstudo = Date.now();
    cardAtivoRef.tempoEstudo = (cardAtivoRef.tempoEstudo || 0) + segundosCardAtual;
    salvarDB(); 
    alert("🏆 Sessão Concluída!"); 
    voltarAoDashboard();
}

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    carregarTema();
    if(document.getElementById('userInput')) {
        document.getElementById('userInput').addEventListener('input', (e) => checkInput(e.target));
    }
    renderizarPastas(); 
    atualizarDashboard();
});