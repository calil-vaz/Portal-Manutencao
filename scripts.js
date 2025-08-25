let dadosOriginais = [];
let dadosFiltrados = [];
let dadosPlanejamento = [];
let dadosPlanejamentoRegional = [];
let charts = {};

const loadingElement = document.getElementById('loading');
const errorElement = document.getElementById('error-message');
const filialFilter = document.getElementById('filial-filter');
const encarregadoFilter = document.getElementById('encarregado-filter');
const subregionalFilter = document.getElementById('subregional-filter');
const bandeiraFilter = document.getElementById('bandeira-filter');
const clearFiltersBtn = document.getElementById('clear-filters');

// Mapeamento de famílias para contas/linhas do planejamento
const mapeamentoFamilias = {
    'EMPILHADEIRAS PREVENTIVA': ['23.07 - Manut. Prev. Empilhadeiras'],
    'EMPILHADEIRAS CORRETIVA': ['22.07 - Manutenção Empilhadeiras'],
    'MANUTENÇÃO CORRETIVA CIVIL PREDIAL/ PPCI-SPDA/ETE-ETA/ESGOTO': ['22.03 - Civil Predial/PPCI-SPDA/ETE-ETA/Esgoto'],
    'MANUTENÇÃO PREVENTIVA CIVIL PREDIAL/ PPCI-SPDA/ETE-ETA/ESGOTO': ['23.03 - Manut. Prev. Civil Predial/PPCI-SPDA/ETE-ETA/Esgoto'],
    'REFRIGERAÇÃO CORRETIVA': ['22.02 - Refrigeração'],
    'REFRIGERAÇÃO PREVENTIVA': ['23.02 - Manut. Prev. Refrigeração'],
    'ELETRICA/GERADORES/NOBREAKS PREVENTIVA': ['23.05 - Manut. Prev. Elétrica/Geradores/Nobreaks'],
    'ELETRICA/GERADORES/NOBREAKS CORRETIVA': ['22.05 - Elétrica/Geradores/Nobreaks'],
    'CARRINHOS PREVENTIVA': ['23.04 - Manut. Prev. Carrinhos'],
    'CARRINHOS CORRETIVA': ['22.04 - Carrinhos'],
    'MAQUINAS / EQUIPAMENTOS CORRETIVA': ['22.01 - Máquinas e Equipamentos'],
    'MAQUINAS / EQUIPAMENTOS PREVENTIVA': ['23.01 - Manut. Prev. Máquinas e Equipamentos'],
    'CLIMATIZAÇÃO PREVENTIVA': ['23.08 - Manut. Climatização'],
    'CLIMATIZAÇÃO CORRETIVA': ['22.08 - Climatização']
};


function converterValorBrasileiro(valorStr) {
    if (!valorStr) return 0;
    
    const valorString = String(valorStr).trim();
    
    // Se já é um número (sem R$ e sem vírgula), retornar diretamente
    if (valorString.replace('.', '').replace('-', '').replace(/\d/g, '') === '') {
        return parseFloat(valorString) || 0;
    }
    
    // Se tem R$ ou vírgula, é formato brasileiro
    if (valorString.includes('R$') || valorString.includes(',')) {
        const valorLimpo = valorString
            .replace('R$', '')
            .replace(/\./g, '') // Remove pontos (separadores de milhares)
            .replace(',', '.') // Substitui vírgula por ponto (separador decimal)
            .trim();
        
        const numero = parseFloat(valorLimpo);
        return isNaN(numero) ? 0 : numero;
    }
    
    // Caso padrão
    const numero = parseFloat(valorString);
    return isNaN(numero) ? 0 : numero;
}

document.addEventListener('DOMContentLoaded', function() {
    carregarDados();
    configurarEventListeners();
});

function configurarEventListeners() {
    filialFilter.addEventListener('change', aplicarFiltros);
    encarregadoFilter.addEventListener('change', aplicarFiltros);
    subregionalFilter.addEventListener('change', aplicarFiltros);
    bandeiraFilter.addEventListener('change', aplicarFiltros);
    clearFiltersBtn.addEventListener('click', limparFiltros);
}

async function carregarDados() {
    try {
        mostrarLoading(true);
        
        const responseDados = await fetch('dados.json');
        if (!responseDados.ok) {
            throw new Error(`HTTP error! status: ${responseDados.status}`);
        }
        
        const responsePlanejamento = await fetch('planejamento.json');
        if (!responsePlanejamento.ok) {
            throw new Error(`HTTP error! status: ${responsePlanejamento.status}`);
        }
        
        const responsePlanejamentoRegional = await fetch("planejamentoContasRegional.json");
        if (!responsePlanejamentoRegional.ok) {
            throw new Error(`HTTP error! status: ${responsePlanejamentoRegional.status}`);
        }
        
        const dadosBrutos = await responseDados.json();
        dadosPlanejamento = await responsePlanejamento.json();
        dadosPlanejamentoRegional = await responsePlanejamentoRegional.json();
        
        dadosOriginais = dadosBrutos.filter(item => {
            const encarregado = String(item.ENCARREGADO || '').trim();
            return encarregado !== '';
        });
        
        dadosFiltrados = [...dadosOriginais];
        
        popularFiltros();
        atualizarDashboard();
        
        validarLojasSubregional();
        
        mostrarLoading(false);
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        mostrarErro(true);
        mostrarLoading(false);
    }
}

function mostrarLoading(mostrar) {
    loadingElement.style.display = mostrar ? 'flex' : 'none';
}

function mostrarErro(mostrar) {
    errorElement.style.display = mostrar ? 'block' : 'none';
}

function popularFiltros() {
    const filiaisUnicas = [...new Set(dadosPlanejamento.map(item => item.Loja))].sort((a, b) => a - b);
    filialFilter.innerHTML = '<option value="">Todas as Filiais</option>';
    filiaisUnicas.forEach(filial => {
        const option = document.createElement('option');
        option.value = filial;
        option.textContent = `Filial ${filial}`;
        filialFilter.appendChild(option);
    });

    const encarregadosUnicos = [...new Set(dadosOriginais.map(item => item.ENCARREGADO))].sort();
    encarregadoFilter.innerHTML = '<option value="">Todos os Encarregados</option>';
    encarregadosUnicos.forEach(encarregado => {
        const option = document.createElement('option');
        option.value = encarregado;
        option.textContent = encarregado;
        encarregadoFilter.appendChild(option);
    });
}

function aplicarFiltros() {
    dadosFiltrados = dadosOriginais.filter(item => {
        const filialMatch = !filialFilter.value || item.FILIAL.toString() === filialFilter.value;
        const encarregadoMatch = !encarregadoFilter.value || item.ENCARREGADO === encarregadoFilter.value;
        
        const infoLoja = obterInfoLoja(item.FILIAL);
        const subregionalMatch = !subregionalFilter.value || infoLoja.subregional === subregionalFilter.value;
        const bandeiraMatch = !bandeiraFilter.value || infoLoja.bandeira === bandeiraFilter.value;
        
        return filialMatch && encarregadoMatch && subregionalMatch && bandeiraMatch;
    });
    
    atualizarDashboard();
}

function limparFiltros() {
    filialFilter.value = '';
    encarregadoFilter.value = '';
    subregionalFilter.value = '';
    bandeiraFilter.value = '';
    dadosFiltrados = [...dadosOriginais];
    atualizarDashboard();
}

function atualizarDashboard() {
    atualizarEstatisticasGerais();
    atualizarGraficos();
    atualizarCardsFamilia();
    atualizarPlanilhaDemandasSemPedido();
}

function atualizarEstatisticasGerais() {
    const totalDemandas = dadosFiltrados.length;
    document.getElementById('total-demandas').textContent = totalDemandas.toLocaleString('pt-BR');

    const demandasComPedido = dadosFiltrados.filter(item => 
        item['STATUS PEDIDO'] === 'PEDIDO ACEITO'
    ).length;
    document.getElementById('demandas-com-pedido').textContent = demandasComPedido.toLocaleString('pt-BR');

    const demandasSemValor = dadosFiltrados.filter(item => 
        !item['VALOR DA DEMANDA'] || converterValorBrasileiro(item['VALOR DA DEMANDA']) <= 0
    ).length;
    document.getElementById('demandas-sem-valor').textContent = demandasSemValor.toLocaleString('pt-BR');
}

function atualizarGraficos() {
    criarGraficoNimbi();
    criarGraficoStatusPedido();
    criarGraficoCorretivaPreventiva();
    criarGraficoTopFiliais();
}

function criarGraficoNimbi() {
    const ctx = document.getElementById('nimbi-chart').getContext('2d');
    
    if (charts.nimbi) {
        charts.nimbi.destroy();
    }
    
    const statusCount = dadosFiltrados.reduce((acc, item) => {
        const status = item.NIMBI || 'NÃO INFORMADO';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {});
    
    const labels = Object.keys(statusCount);
    const data = Object.values(statusCount);
    const colors = ['#10b981', '#ff4757', '#ff6b6b', '#4ecdc4', '#45b7d1'];
    
    charts.nimbi = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${context.parsed} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

function criarGraficoStatusPedido() {
    const ctx = document.getElementById('status-pedido-chart').getContext('2d');
    
    if (charts.statusPedido) {
        charts.statusPedido.destroy();
    }
    
    const statusCount = dadosFiltrados.reduce((acc, item) => {
        const status = item['STATUS PEDIDO'] || 'NÃO INFORMADO';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {});
    
    const labels = Object.keys(statusCount);
    const data = Object.values(statusCount);
    const colors = ['#10b981', '#ff4757', '#45b7d1', '#96ceb4', '#feca57'];
    
    charts.statusPedido = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${context.parsed} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

function criarGraficoCorretivaPreventiva() {
    const ctx = document.getElementById('corretiva-preventiva-chart').getContext('2d');
    
    if (charts.corretivaPreventiva) {
        charts.corretivaPreventiva.destroy();
    }
    
    const valores = dadosFiltrados.reduce((acc, item) => {
        const familia = String(item.FAMILIA || '').toUpperCase();
        const valor = converterValorBrasileiro(item['VALOR DA DEMANDA']);
        const numeroPedido = String(item['NUMERO  PEDIDO'] || '').trim();
        
        if (valor > 0 && numeroPedido !== '') {
            if (familia.includes('CORRETIVA')) {
                acc.corretiva += valor;
            } else if (familia.includes('PREVENTIVA')) {
                acc.preventiva += valor;
            }
        }
        
        return acc;
    }, { corretiva: 0, preventiva: 0 });
    
    const total = valores.corretiva + valores.preventiva;
    
    if (total === 0) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.font = '16px Arial';
        ctx.fillStyle = '#666';
        ctx.textAlign = 'center';
        ctx.fillText('Nenhum dado disponível', ctx.canvas.width / 2, ctx.canvas.height / 2);
        return;
    }
    
    const labels = ['Corretiva', 'Preventiva'];
    const data = [valores.corretiva, valores.preventiva];
    const colors = ['#d12127', '#072f68'];
    
    charts.corretivaPreventiva = new Chart(ctx, {
        type: 'bar', // Alterado de 'pie' para 'bar'
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 1,
                borderColor: '#333'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false // remove a legenda, já que temos labels no eixo
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const valor = context.parsed.y;
                            const percentage = ((valor / total) * 100).toFixed(1);
                            const valorFormatado = valor.toLocaleString('pt-BR', {
                                style: 'currency',
                                currency: 'BRL'
                            });
                            return `${context.label}: ${valorFormatado} (${percentage}%)`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value.toLocaleString('pt-BR', {
                                style: 'currency',
                                currency: 'BRL'
                            });
                        }
                    }
                }
            }
        }
    });
}


function criarGraficoTopFiliais() {
    const ctx = document.getElementById('top-filiais-chart').getContext('2d');
    
    if (charts.topFiliais) {
        charts.topFiliais.destroy();
    }
    
    const filiaisCount = dadosFiltrados.reduce((acc, item) => {
        const filial = `Filial ${item.FILIAL}`;
        acc[filial] = (acc[filial] || 0) + 1;
        return acc;
    }, {});
    
    const sortedFiliais = Object.entries(filiaisCount)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 15);
    
    const labels = sortedFiliais.map(([filial]) => filial);
    const data = sortedFiliais.map(([, count]) => count);
    
    charts.topFiliais = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Número de Demandas',
                data: data,
                backgroundColor: '#d12127',
                borderColor: '#072f68',
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.label}: ${context.parsed.y} demandas`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

function atualizarCardsFamilia() {
    const container = document.getElementById('family-cards-container');
    container.innerHTML = '';
    
    const lojasRelevantes = obterLojasRelevantesParaFiltro();
    
    const familiasUnicas = [...new Set(dadosFiltrados.map(item => item.FAMILIA || 'NÃO INFORMADO'))];
    
    if (familiasUnicas.length === 0) {
        familiasUnicas.push(
            'EMPILHADEIRAS PREVENTIVA',
            'EMPILHADEIRAS CORRETIVA',
            'MANUTENÇÃO CORRETIVA - CIVIL PREDIAL/ PPCI-SPDA/ETE-ETA/ESGOTO',
            'REFRIGERAÇÃO CORRETIVA',
            'MANUTENÇÃO PREVENTIVA - CIVIL PREDIAL/ PPCI-SPDA/ETE-ETA/ESGOTO',
            'ELETRICA/GERADORES/NOBREAKS PREVENTIVA',
            'CARRINHOS PREVENTIVA',
            'MAQUINAS / EQUIPAMENTOS CORRETIVA',
            'REFRIGERAÇÃO PREVENTIVA',
            'CARRINHOS CORRETIVA',
            'ELETRICA/GERADORES/NOBREAKS CORRETIVA',
            'MAQUINAS / EQUIPAMENTOS PREVENTIVA',
            'CLIMATIZAÇÃO PREVENTIVA',
            'CLIMATIZAÇÃO CORRETIVA'
        );
    }
    
    const familias = {};
    
    familiasUnicas.forEach(familia => {
        familias[familia] = {
            valorGasto: 0,
            valorPrevisto: 0,
            valorPlanejado: 0,
            demandasSemValor: 0
        };
    });
    
    dadosFiltrados.forEach(item => {
        const familia = item.FAMILIA || 'NÃO INFORMADO';
        const valor = converterValorBrasileiro(item['VALOR DA DEMANDA']);
        const numeroPedido = item['NUMERO  PEDIDO'];
        
        if (!familias[familia]) {
            familias[familia] = {
                valorGasto: 0,
                valorPrevisto: 0,
                valorPlanejado: 0,
                demandasSemValor: 0
            };
        }
        
        if (valor > 0) {
            if (numeroPedido && numeroPedido.toString().trim() !== '') {
                familias[familia].valorGasto += valor;
            } else {
                familias[familia].valorPrevisto += valor;
            }
        } else {
            familias[familia].demandasSemValor++;
        }
    });
    
    Object.keys(familias).forEach(familia => {
        let valorPlanejadoTotal = 0;
        
        // Extrair o nome base da família (sem o código da conta)
        const familiaBase = familia.split(' - ')[0];
        
        // Para filtros subregionais, usar o novo arquivo planejamentoContasRegional.json
        if (subregionalFilter.value && (subregionalFilter.value === 'NORTE' || subregionalFilter.value === 'VALE')) {
            valorPlanejadoTotal = calcularValorPlanejado(familiaBase, subregionalFilter.value);
        } else {
            // Para outros filtros, usar o método original
            valorPlanejadoTotal = calcularValorPlanejado(familiaBase, "");
        }
        
        familias[familia].valorPlanejado = valorPlanejadoTotal;
    });
    
    const familiasComDados = Object.entries(familias).filter(([familia, valores]) => {
        return valores.valorGasto > 0 || 
               valores.valorPrevisto > 0 || 
               valores.valorPlanejado > 0 || 
               valores.demandasSemValor > 0;
    });
    
    familiasComDados.forEach(([familia, valores]) => {
        const card = document.createElement('div');
        card.className = 'family-card';
        
        card.innerHTML = `
            <h4>${familia}</h4>
            <div class="family-values">
                <div class="value-item value-gasto">
                    <span>Valor Gasto</span>
                    <strong>R$ ${valores.valorGasto.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })}</strong>
                </div>
                <div class="value-item value-previsto">
                    <span>Valor Previsto</span>
                    <strong>R$ ${valores.valorPrevisto.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })}</strong>
                </div>
                <div class="value-item value-planejado">
                    <span>Valor Planejado</span>
                    <strong>R$ ${valores.valorPlanejado.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })}</strong>
                </div>
                <div class="value-item demandas-sem-valor">
                    <span>Demandas sem Valor</span>
                    <strong>${valores.demandasSemValor}</strong>
                </div>
            </div>
        `;
        
        container.appendChild(card);
    });
}

function obterLojasRelevantesParaFiltro() {
    const todasLojasUnicas = [...new Set(dadosPlanejamento.map(item => Number(item.Loja)))];
    
    const lojasRelevantes = todasLojasUnicas.filter(loja => {
        if (filialFilter.value) {
            return loja.toString() === filialFilter.value;
        }
        
        const infoLoja = obterInfoLoja(loja);
        
        if (subregionalFilter.value && infoLoja.subregional !== subregionalFilter.value) {
            return false;
        }
        
        if (bandeiraFilter.value && infoLoja.bandeira !== bandeiraFilter.value) {
            return false;
        }
        
        return true;
    });
    
    return [...new Set(lojasRelevantes.map(loja => Number(loja)))];
}

function obterInfoLoja(filial) {
    const info = dadosPlanejamento.find(item => Number(item.Loja) === Number(filial));
    return {
        subregional: info ? info.SUB : 'NÃO INFORMADO',
        bandeira: info ? info.BANDEIRA : 'NÃO INFORMADO'
    };
}

function calcularValorPlanejado(familiaBase, subregionalFilterValue) {
    const contasLinhas = mapeamentoFamilias[familiaBase];
    if (!contasLinhas) {
        return 0;
    }

    let valorTotal = 0;

    contasLinhas.forEach(contaLinha => {
        // Extrair o código numérico da conta para busca mais robusta
        const codigoContaMatch = contaLinha.match(/(\d{2}\.\d{2})/);
        const codigoConta = codigoContaMatch ? codigoContaMatch[1] : null;

        const itemPlanejamentoRegional = dadosPlanejamentoRegional.find(item => {
            const itemContaLinha = String(item["Conta/linha"] || "").trim();
            // Normalizar e buscar pelo código numérico
            const itemCodigoContaMatch = itemContaLinha.match(/(\d{2}\.\d{2})/);
            const itemCodigoConta = itemCodigoContaMatch ? itemCodigoContaMatch[1] : null;
            
            return codigoConta && itemCodigoConta && itemCodigoConta === codigoConta;
        });

        if (itemPlanejamentoRegional) {
            if (subregionalFilterValue === "NORTE") {
                valorTotal += converterValorBrasileiro(itemPlanejamentoRegional["NORTE/FORT"]);
            } else if (subregionalFilterValue === "VALE") {
                valorTotal += converterValorBrasileiro(itemPlanejamentoRegional["VALE/FORT"]);
            } else { // Sem filtro de subregional
                valorTotal += converterValorBrasileiro(itemPlanejamentoRegional["TOTAL GERAL"]);
            }
        }
    });
    return valorTotal;
}

function formatarDataBR(dataISO) {
    if (!dataISO) return "";
    const date = new Date(dataISO);
    if (isNaN(date.getTime())) return ""; // Invalid date
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}

function converterDataBR(dataISO) {
    if (!dataISO) return null;
    try {
        return new Date(dataISO);
    } catch (error) {
        return null;
    }
}

function calcularDiasUteis(dataInicio, dataFim) {
    let dias = 0;
    const inicio = new Date(dataInicio);
    const fim = new Date(dataFim);
    
    while (inicio <= fim) {
        const diaSemana = inicio.getDay();
        if (diaSemana !== 0 && diaSemana !== 6) {
            dias++;
        }
        inicio.setDate(inicio.getDate() + 1);
    }
    
    return dias;
}

function atualizarPlanilhaDemandasSemPedido() {
    const tableBody = document.getElementById('demandas-sem-pedido-body');
    tableBody.innerHTML = '';

    const demandasSemPedido = dadosFiltrados.filter(item => {
        const statusPedido = String(item['STATUS PEDIDO'] || '').trim().toUpperCase();
        const dataRC = item['DATA RC'];
        
        if (statusPedido === 'SEM PEDIDO' && dataRC) {
            const dataRCDate = converterDataBR(dataRC);
            if (dataRCDate) {
                const hoje = new Date();
                const diasUteis = calcularDiasUteis(dataRCDate, hoje);
                return diasUteis > 4;
            }
        }
        return false;
    }).sort((a, b) => {
        const dataA = converterDataBR(a['DATA RC']);
        const dataB = converterDataBR(b['DATA RC']);
        return dataA - dataB;
    });
    
    demandasSemPedido.forEach(item => {
        const row = tableBody.insertRow();
        row.insertCell().textContent = item.ENCARREGADO || '';
        row.insertCell().textContent = item.FILIAL || '';
        row.insertCell().textContent = item.SS || '';
        row.insertCell().textContent = item["DESCRIÇÃO DEMANDA"] || "";
        row.insertCell().textContent = formatarDataBR(item["PREVISÃO PEDIDO"]);
        
        const dataRCDate = converterDataBR(item['DATA RC']);
        const hoje = new Date();
        const diasUteis = dataRCDate ? calcularDiasUteis(dataRCDate, hoje) : 0;
        
        const diasCell = row.insertCell();
        diasCell.textContent = `${diasUteis} dias`;
        diasCell.classList.add("dias-sem-pedido");
        
        if (diasUteis > 7) {
            diasCell.classList.add("critico");
        } else if (diasUteis > 4) {
            diasCell.classList.add("alerta");
        }
    });

    if (demandasSemPedido.length === 0) {
        const row = tableBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 6;
        cell.textContent = 'Nenhuma demanda sem pedido há mais de 4 dias úteis.';
        cell.style.textAlign = 'center';
    }
}

function validarLojasSubregional() {
    const lojasNorteFort = dadosPlanejamento.filter(item => item.SUB === 'NORTE' && item.BANDEIRA === 'FORT').map(item => item.Loja);
    const lojasValeFort = dadosPlanejamento.filter(item => item.SUB === 'VALE' && item.BANDEIRA === 'FORT').map(item => item.Loja);
}

document.querySelector(".table-btn[title=\"Atualizar\"]").addEventListener("click", function() {
    carregarDados(); // Ou atualizarDashboard();
});

document.querySelector(".table-btn[title=\"Exportar\"]").addEventListener("click", function() {
    // Lógica para exportar dados da tabela para CSV
    let csvContent = "data:text/csv;charset=utf-8,";
    const rows = document.querySelectorAll("#demandas-sem-pedido-table tr");
    rows.forEach(function(row) {
        let rowData = [];
        row.querySelectorAll("th, td").forEach(function(cell) {
            rowData.push(cell.innerText);
        });
        csvContent += rowData.join(";") + "\n";
    });

    var encodedUri = encodeURI(csvContent);
    var link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "demandas_sem_pedido.csv");
    document.body.appendChild(link); 
    link.click();
    document.body.removeChild(link);
});