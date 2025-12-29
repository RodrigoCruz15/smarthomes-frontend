/* ============================================
   SMART HOMES - SENSOR DETAILS LOGIC
   ============================================ */

// 1. Verificação de Autenticação
if (!api.isAuthenticated()) {
    window.location.href = 'index.html';
}

// 2. Variáveis Globais e Estado
const urlParams = new URLSearchParams(window.location.search);
const sensorId = urlParams.get('id');
const homeId = urlParams.get('homeId');

let currentSensor = null;
let readings = [];
let rules = [];

const SENSOR_UNITS = {
    Temperature: ['Celsius', 'Fahrenheit', 'Kelvin'],
    Humidity: ['Percentage'],
    EnergyConsumption: ['Watts', 'KilowattHour'],
    Motion: ['Binary', 'Boolean'],
    Light: ['Lux', 'Percentage'],
    AirQuality: ['PPM', 'AQI'],
    DoorWindow: ['Binary', 'Boolean'],
    WaterLeak: ['Binary', 'Boolean']
};

// Redireciona se os parâmetros básicos falharem
if (!sensorId || !homeId) {
    window.location.href = 'dashboard.html';
}

/* ============================================
   INICIALIZAÇÃO E CARREGAMENTO
   ============================================ */

async function loadSensorDetails() {
    try {
        showLoading();
        // Obtém o sensor específico
        const sensors = await api.getSensors();
        currentSensor = sensors.find(s => s.id === sensorId);
        
        if (!currentSensor) {
            showMessage('Sensor não encontrado', 'error');
            setTimeout(() => window.location.href = `home-details.html?id=${homeId}`, 2000);
            return;
        }
        
        
        await Promise.all([
            loadReadings(),
            loadRules(),
            loadAlertsAndRules(),
        ]);
        updateUI();
        
    } catch (error) {
        showMessage('Erro ao carregar sensor: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function updateUI() {
    document.getElementById('user-name').textContent = JSON.parse(localStorage.getItem('user')).fullName;
    document.getElementById('user-email').textContent = JSON.parse(localStorage.getItem('user')).email;
    


    document.getElementById('breadcrumb-home').href = `home-details.html?id=${homeId}`;
    document.getElementById('sensor-name').textContent = currentSensor.name;
    document.getElementById('breadcrumb-sensor-name').textContent = currentSensor.name;
    document.getElementById('sensor-type').textContent = formatSensorType(currentSensor.type);
    document.getElementById('sensor-unit').textContent = currentSensor.unit;
    document.getElementById('reading-unit-helper').textContent = currentSensor.unit;
    
    const statusBadge = document.getElementById('sensor-status');
    statusBadge.textContent = currentSensor.isActive ? 'Ativo' : 'Inativo';
    statusBadge.className = `badge badge-${currentSensor.isActive ? 'success' : 'warning'}`;
    
    if (currentSensor.lastReadingAt) {
        document.getElementById('last-reading-time').textContent = formatDateTime(currentSensor.lastReadingAt);
    }
}

/* ============================================
   GESTÃO DE LEITURAS
   ============================================ */

async function loadReadings() {
    try {
        readings = await api.getReadingsBySensor(sensorId, 20);
        document.getElementById('reading-count').textContent = readings.length;
        
        if (readings.length === 0) {
            document.getElementById('readings-container').innerHTML = '';
            document.getElementById('empty-readings').classList.remove('hidden');
        } else {
            renderReadings(readings);
            document.getElementById('last-reading-value').textContent = `${readings[0].value} ${currentSensor.unit}`;
        }
    } catch (e) { console.error(e); }
}

function renderReadings(data) {
    const container = document.getElementById('readings-container');
    document.getElementById('empty-readings').classList.add('hidden');
    
    container.innerHTML = `
        <div class="card">
            <div class="card-body">
                <table>
                    <thead>
                        <tr>
                            <th>Data/Hora</th>
                            <th style="text-align: right;">Valor</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.map(r => `
                            <tr>
                                <td>${formatDateTime(r.timestamp)}</td>
                                <td style="text-align: right; font-weight: 600;">${r.value} ${currentSensor.unit}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>`;
}

/* ============================================
   GESTÃO DE REGRAS
   ============================================ */

async function loadRules() {
    try {
        rules = await api.getAlertRulesBySensor(sensorId);
        document.getElementById('rule-count').textContent = rules.filter(r => r.isActive).length;
        
        if (rules.length === 0) {
            document.getElementById('rules-container').innerHTML = '';
            document.getElementById('empty-rules').classList.remove('hidden');
        } else {
            renderRules(rules);
        }
    } catch (e) { console.error(e); }
}

function renderRules(data) {
    const container = document.getElementById('rules-container');
    document.getElementById('empty-rules').classList.add('hidden');
    
    container.innerHTML = `<div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));">
        ${data.map(rule => `
            <div class="card">
                <div class="card-header">
                    <h4 class="card-title">${rule.name}</h4>
                    <span class="badge badge-${rule.severity === 'Critico' ? 'danger' : 'Aviso'}">${rule.severity}</span>
                </div>
                <div class="card-body">
                    <p><strong>Condição:</strong> ${formatCondition(rule.condition)} ${rule.threshold}</p>
                    <p><strong>Mensagem:</strong> ${rule.message}</p>
                </div>
                <div class="card-footer">
                    <button class="btn btn-danger btn-sm" onclick="deleteRule('${rule.id}', '${rule.name}')">Remover</button>
                </div>
            </div>
        `).join('')}
    </div>`;
}

async function loadAlertsAndRules() {
    try {
        if (!homeId) {
            console.warn('homeId não definido');
            return;
        }

        // Buscar alertas não reconhecidos da casa
        const alertsData = await api.getUnacknowledgedAlerts(homeId);
        
        console.log("Resposta da API (Alertas):", alertsData);

        let alertCount = 0;

        if (alertsData) {
            if (Array.isArray(alertsData)) {
                // Se for uma lista de alertas
                alertCount = alertsData.length;
                console.log(`${alertCount} alertas não reconhecidos encontrados`);
            } else if (typeof alertsData === 'number') {
                // Se a API devolver apenas o número diretamente
                alertCount = alertsData;
            } else if (typeof alertsData === 'object' && alertsData.count !== undefined) {
                // Se a API devolver um objeto tipo { count: 5 }
                alertCount = alertsData.count;
            }
        }

        // Atualizar badge de alertas no header
        const alertElement = document.getElementById('alert-count');
        if (alertElement) {
            alertElement.textContent = alertCount;
            console.log(`Badge atualizado: ${alertCount} alertas`);
        } else {
            console.warn('Elemento #alert-count não encontrado no HTML');
        }

        // ✅ CORRIGIDO: Buscar regras apenas do sensor atual
        console.log(`Carregar regras para sensorId: ${sensorId}`);
        
        const sensorRules = await api.getAlertRulesBySensor(sensorId);
        
        if (sensorRules && Array.isArray(sensorRules)) {
            const activeRulesCount = sensorRules.filter(r => r.isActive).length;
            
            const ruleElement = document.getElementById('rule-count');
            if (ruleElement) {
                ruleElement.textContent = activeRulesCount;
                console.log(`📋 Regras ativas atualizadas: ${activeRulesCount}`);
            }
        }

    } catch (error) {
        console.error("Erro ao carregar Alertas/Regras:", error);
        
        // Garantir que os badges não ficam vazios
        const alertElement = document.getElementById('alert-count');
        if (alertElement) {
            alertElement.textContent = '0';
        }
        
        const ruleElement = document.getElementById('rule-count');
        if (ruleElement) {
            ruleElement.textContent = '0';
        }
    }
    
}

/* ============================================
   MODAIS E FORMULÁRIOS
   ============================================ */

// Funções de Abrir/Fechar Genéricas
function showAddReadingModal() { document.getElementById('add-reading-modal').classList.remove('hidden'); }
function closeAddReadingModal() { document.getElementById('add-reading-modal').classList.add('hidden'); document.getElementById('add-reading-form').reset(); }
function showAddRuleModal() { document.getElementById('add-rule-modal').classList.remove('hidden'); }
function closeAddRuleModal() { document.getElementById('add-rule-modal').classList.add('hidden'); document.getElementById('add-rule-form').reset(); }
function closeEditSensorModal() { document.getElementById('edit-sensor-modal').classList.add('hidden'); }

// Lógica de Edição de Sensor
async function showEditSensorModal() {
    try {
        showLoading();
        // Re-carrega dados frescos para o modal
        const sensors = await api.getSensors();
        const sensor = sensors.find(s => s.id === sensorId);

        document.getElementById('edit-sensor-id').value = sensor.id;
        document.getElementById('edit-sensor-name').value = sensor.name;
        document.getElementById('edit-sensor-type').value = sensor.type;
        
        // Atualiza unidades dinamicamente para o modal de edição
        updateSensorUnit('edit-sensor-type', 'edit-sensor-unit');
        document.getElementById('edit-sensor-unit').value = sensor.unit;

        document.getElementById('edit-sensor-modal').classList.remove('hidden');
    } catch (error) {
        showMessage('Erro ao carregar dados de edição');
    } finally {
        hideLoading();
    }
}

// Submissão da Edição
document.getElementById('update-sensor-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sId = document.getElementById('edit-sensor-id').value;

    const updatedData = {
        id: sId,
        homeId: homeId,
        name: document.getElementById('edit-sensor-name').value,
        type: document.getElementById('edit-sensor-type').value,
        unit: document.getElementById('edit-sensor-unit').value,
        isActive: true
    };

    try {
        showLoading();
        await api.updateSensor(sId, updatedData);
        showMessage('Sensor atualizado com sucesso!', 'success');
        closeEditSensorModal();
        setTimeout(() => location.reload(), 1000);
    } catch (error) {
        showMessage('Erro ao atualizar sensor', 'error');
    } finally {
        hideLoading();
    }
});



// Outras Submissões
document.getElementById('add-reading-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = parseFloat(document.getElementById('reading-value').value);
    try {
        await api.createReading(sensorId, val);
        showMessage('Leitura registada', 'success');
        closeAddReadingModal();
        await Promise.all([
            loadReadings(),
            loadAlertsAndRules()
        ]);
    } catch (e) { showMessage('Erro ao criar leitura', 'error'); }
});

document.getElementById('add-rule-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
        sensorId: sensorId,
        name: document.getElementById('rule-name').value,
        condition: document.getElementById('rule-condition').value,
        threshold: parseFloat(document.getElementById('rule-threshold').value),
        severity: document.getElementById('rule-severity').value,
        message: document.getElementById('rule-message').value
    };
    try {
        await api.createAlertRule(data);
        showMessage('Regra criada', 'success');
        closeAddRuleModal();
        
        await Promise.all([
            loadRules(),
            loadAlertsAndRules()
        ]);

    } catch (e) { showMessage('Erro ao criar regra', 'error'); }
});

/* ============================================
   UTILITÁRIOS
   ============================================ */

// Unidade depende do Tipo (Funciona para Adicionar e Editar)
function updateSensorUnit(typeId, unitId) {
    const type = document.getElementById(typeId).value;
    const unitSelect = document.getElementById(unitId);
    const units = SENSOR_UNITS[type] || [];
    unitSelect.innerHTML = units.map(u => `<option value="${u}">${u}</option>`).join('');
}

async function deleteRule(id, name) {
    if (!confirm(`Remover regra "${name}"?`)) return;
    try {
        await api.deleteAlertRule(id);
        showMessage('Regra removida', 'success');
        await Promise.all([
            loadRules(),
            loadAlertsAndRules()
        ]);
    } catch (e) { showMessage('Erro ao remover'); }
}

function showLoading() { document.getElementById('loading')?.classList.remove('hidden'); }
function hideLoading() { document.getElementById('loading')?.classList.add('hidden'); }

function showMessage(text, type = 'success') {
    const container = document.getElementById('message-container');
    if (!container) return;
    container.innerHTML = `<div class="alert alert-${type}">${text}</div>`;
    setTimeout(() => container.innerHTML = '', 3000);
}

function formatSensorType(t) {
    const types = { Temperature: 'Temperatura', Humidity: 'Humidade', EnergyConsumption: 'Consumo Energético', Motion: 'Movimento', Light: 'Luminosidade', AirQuality: 'Qualidade do Ar', DoorWindow: 'Porta/Janela', WaterLeak: 'Fuga de Água' };
    return types[t] || t;
}

function formatCondition(c) {
    const conds = { GreaterThan: '>', LessThan: '<', Equals: '=', GreaterThanOrEqual: '≥', LessThanOrEqual: '≤' };
    return conds[c] || c;
}

function formatDateTime(d) {
    return new Date(d).toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function logout() {
    if (confirm('Sair do sistema?')) { api.logout(); window.location.href = 'index.html'; }
}

// Iniciar Processo
loadSensorDetails();