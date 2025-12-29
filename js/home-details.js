// ===== Autenticação =====
if (!api.isAuthenticated()) {
    location.href = 'index.html';
}

const user = JSON.parse(localStorage.getItem('user'));
document.getElementById('user-name').textContent = user.fullName;
document.getElementById('user-email').textContent = user.email;


// ===== Parametros =====
const params = new URLSearchParams(location.search);
window.homeId = params.get('id'); // Define globalmente para o notifications.js


if (!window.homeId) {
    location.href = 'dashboard.html';
}

// ===== Estado =====
let sensors = [];

// ===== Mapeamento =====
const SENSOR_UNITS = {
    Temperature: ['Celsius'],
    Humidity: ['Percentage'],
    EnergyConsumption: ['Watts'],
    Motion: ['Binary', 'Boolean'],
    Light: ['Lux', 'Percentage'],
};

// ===== Inicialização =====
init();

async function init() {
    showLoading();
    try {
        await loadHome();
        await loadSensors();
        await loadAlertsAndRules();
    } catch (e) {
        showMessage(e.message);
    } finally {
        hideLoading();
    }
}

// ===== Casa =====
async function loadHome() {
    const home = await api.getHome(homeId);

    document.getElementById('home-name').textContent = home.name;
    document.getElementById('breadcrumb-home-name').textContent = home.name;
    document.getElementById('home-address').textContent = home.address;
    document.getElementById('home-area').textContent = `${home.area} m²`;

    const badge = document.getElementById('home-status');
    badge.textContent = home.status;
    badge.className = `badge badge-${home.status === 'Active' ? 'success' : 'warning'}`;

    loadWeather();
}

async function loadWeather() {
    try {
        const data = await api.getHomeWithWeather(homeId);
        document.getElementById('humidity').textContent =
            data?.weather ? `${data.weather.humidity.toFixed(1)}%` : 'Sem dados';
        document.getElementById('outdoor-temp').textContent =
            data?.weather ? `${data.weather.temperature.toFixed(1)}°C` : 'Sem dados';
        document.getElementById('city').textContent =
            data?.weather ? `${data.weather.city}` : 'Cidade não encontrada';

    } catch {
        document.getElementById('humidity').textContent = 'Erro';
        document.getElementById('outdoor-temp').textContent = 'Erro';
        document.getElementById('city').textContent = 'Erro';
    }
}

// ===== Sensores =====
async function loadSensors() {
    try {
        sensors = await api.getSensorsByHome(homeId);
        document.getElementById('sensor-count').textContent = sensors.length;

        // const container = document.getElementById('sensors-container');
        // const emptyState = document.getElementById('empty-sensors');
        
        // // if (sensors.length === 0) {
        // //     // Limpar container
        // //     if (container) {
        // //         container.innerHTML = '';
        // //     }
            
        // //     // Mostrar estado vazio (se existir)
        // //     if (emptyState) {
        // //         emptyState.classList.remove('hidden');
        // //     }
            
        // //     console.log('📭 Nenhum sensor encontrado');
        // //     return;
        // // }

        // // Esconder estado vazio (se existir)
        // if (emptyState) {
        //     emptyState.classList.add('hidden');
        // }
        
        // Renderizar sensores
        renderSensors(sensors);
    } catch (error) {
        console.error('Erro ao carregar sensores:', error);
        showMessage('Erro ao carregar sensores', 'error');
    }
}

function renderSensors(list) {
    const container = document.getElementById('sensors-container');
    container.innerHTML = list.map(s => `
        <div class="card">
            <div class="card-header">
                <h3>${s.name}</h3>
                <span class="badge badge-${s.isActive ? 'success' : 'warning'}">
                    ${s.isActive ? 'Ativo' : 'Inativo'}
                </span>
            </div>
            <div class="card-body">
                <p>Tipo: ${formatSensorType(s.type)}</p>
                <p>Unidade: ${s.unit}</p>
                <p>Última leitura: ${s.lastReadingAt ? formatDateTime(s.lastReadingAt) : 'Nunca'}</p>
            </div>
            <div class="card-footer">
                <button class="btn btn-primary" onclick="openSensor('${s.id}')">Detalhes</button>
                <button class="btn btn-danger btn-sm" onclick="removeSensor('${s.id}','${s.name}')">Remover</button>
            </div>
        </div>
    `).join('');
}

// ===== Alertas e Regras =====
async function loadAlertsAndRules() {
    try {
        // 1. Obter alertas não lidos de uma só vez
        const alerts = await api.getUnacknowledgedAlerts(homeId);
        document.getElementById('alert-count').textContent = alerts.length;

        // 2. Garantir que temos a lista de sensores atualizada
        // Se a variável global 'sensors' estiver vazia, vamos buscá-la
        if (!sensors || sensors.length === 0) {
            sensors = await api.getSensorsByHome(homeId);
        }

        // 3. OTIMIZAÇÃO PIONEIRA: Usar Promise.all para carregar todas as regras em paralelo
        // Em vez de esperar por um de cada vez, pedimos todos ao mesmo tempo
        const rulesPromises = sensors.map(s => api.getAlertRulesBySensor(s.id));
        const allRulesResults = await Promise.all(rulesPromises);

        // Somar apenas as regras que estão ativas
        let totalActiveRules = 0;
        allRulesResults.forEach(sensorRules => {
            totalActiveRules += sensorRules.filter(x => x.isActive).length;
        });

        document.getElementById('rule-count').textContent = totalActiveRules;

    } catch (error) {
        console.error("Erro ao carregar Alertas/Regras:", error);
        document.getElementById('alert-count').textContent = '0';
        document.getElementById('rule-count').textContent = '0';
    }
}

// ===== Ações =====
function openSensor(id) {
    location.href = `sensor-details.html?id=${id}&homeId=${homeId}`;
}

async function removeSensor(id, name) {
    if (!confirm(`Eliminar "${name}"?`)) return;
    await api.deleteSensor(id);
    showMessage('Sensor eliminado', 'success');

    await Promise.all([
            loadSensors(),
            loadAlertsAndRules()
        ]);
}

// ===== Modal Sensor =====
function showAddSensorModal() {
    document.getElementById('add-sensor-modal').classList.remove('hidden');
}

function closeAddSensorModal() {
    document.getElementById('add-sensor-modal').classList.add('hidden');
    document.getElementById('add-sensor-form').reset();
}

function updateSensorUnit() {
    const type = document.getElementById('sensor-type').value;
    const unit = document.getElementById('sensor-unit');
    unit.innerHTML = (SENSOR_UNITS[type] || [])
        .map(u => `<option value="${u}">${u}</option>`).join('');
}

document.getElementById('add-sensor-form').addEventListener('submit', async e => {
    e.preventDefault();
    await api.createSensor({
        homeId,
        name: e.target['sensor-name'].value,
        type: e.target['sensor-type'].value,
        unit: e.target['sensor-unit'].value
    });
    closeAddSensorModal();
    loadSensors();
    loadAlertsAndRules();
});


document.getElementById('update-home-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Obter o ID da casa (deve estar num input hidden no seu HTML)
    const homeId = document.getElementById('edit-home-id').value;

    // Construir o objeto de dados com a sintaxe correta
    const updatedData = {
        name: document.getElementById('edit-home-name').value,
        address: document.getElementById('edit-home-address').value,
        area: parseFloat(document.getElementById('edit-home-area').value),
        latitude: parseFloat(document.getElementById('edit-home-latitude').value) || 0,
        longitude: parseFloat(document.getElementById('edit-home-longitude').value) || 0,
        ownerId: JSON.parse(localStorage.getItem('user')).userId
    };

    try {
        showLoading();
        // Chamar o método updateHome
        await api.updateHome(homeId, updatedData);
        
        showMessage('Casa atualizada com sucesso!', 'success');
        closeEditHomeModal();
        loadHome(); // Recarregar a lista para refletir as mudanças
    } catch (error) {
        console.error('Erro ao atualizar:', error);
        showMessage('Erro ao atualizar casa', 'error');
    } finally {
        hideLoading();
    }
});

// Função para abrir e preencher o modal
async function showEditHomeModal() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const homeId = urlParams.get('id');
        
        showLoading();
        // Obtém os dados atuais da casa através da API
        const home = await api.getHome(homeId);
        
        // Preenche os campos do formulário no HTML
        document.getElementById('edit-home-id').value = home.id;
        document.getElementById('edit-home-name').value = home.name;
        document.getElementById('edit-home-address').value = home.address;
        document.getElementById('edit-home-area').value = home.area;
        document.getElementById('edit-home-latitude').value = home.latitude;
        document.getElementById('edit-home-longitude').value = home.longitude;

        // Mostra o modal retirando a classe 'hidden'
        document.getElementById('edit-home-modal').classList.remove('hidden');
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        showMessage('Erro ao carregar dados para edição', 'error');
    } finally {
        hideLoading();
    }
}

// Função para fechar o modal
function closeEditHomeModal() {
    document.getElementById('edit-home-modal').classList.add('hidden');
    //document.getElementById('edit-home-form').reset();
}

window.showEditHomeModal = showEditHomeModal;
window.closeEditHomeModal = closeEditHomeModal;



// ===== Utilitários =====
function showLoading() {
    document.getElementById('loading').classList.remove('hidden');
}

function hideLoading() {
    document.getElementById('loading').classList.add('hidden');
}

function showEmptySensors() {
    document.getElementById('empty-sensors').classList.remove('hidden');
}

function showMessage(msg, type = 'error') {
    const c = document.getElementById('message-container');
    c.innerHTML = `<div class="alert alert-${type}">${msg}</div>`;
    setTimeout(() => c.innerHTML = '', 4000);
}

function formatSensorType(t) {
    return {
        Temperature: 'Temperatura',
        Humidity: 'Humidade',
        EnergyConsumption: 'Consumo Energético',
        Motion: 'Movimento',
        Light: 'Luminosidade',
        AirQuality: 'Qualidade do Ar',
        DoorWindow: 'Porta/Janela',
        WaterLeak: 'Fuga de Água'
    }[t] || t;
}

function formatDateTime(d) {
    return new Date(d).toLocaleString('pt-PT');
}

function logout() {
    api.logout();
    location.href = 'index.html';
}
