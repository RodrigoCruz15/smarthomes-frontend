// Verificar autenticacao
if (!api.isAuthenticated()) {
    window.location.href = 'index.html';
}

// Obter dados do utilizador
const user = JSON.parse(localStorage.getItem('user'));
document.getElementById('user-name').textContent = JSON.parse(localStorage.getItem('user')).fullName;
document.getElementById('user-email').textContent = JSON.parse(localStorage.getItem('user')).email;

// Avatar com iniciais

// Variaveis globais
let homes = [];
let unacknowledgedAlerts = {};

// Carregar dashboard
async function loadDashboard() {
    showLoading();
    try {
        const baseHomes = await api.getHomes();
        
        const homesWithRealData = await Promise.all(baseHomes.map(async (home) => {
            const sensors = await api.getSensorsByHome(home.id);
            return {
                ...home,
                sensorCount: sensors.length
            };
        }));

        renderHomes(homesWithRealData);
    } catch (error) {
        showMessage('Erro ao carregar dados da API: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// Carregar alertas nao reconhecidos para todas as casas
async function loadAlertsForHomes() {
    unacknowledgedAlerts = {};
    
    for (const home of homes) {
        try {
            const alerts = await api.getUnacknowledgedAlerts(home.id);
            unacknowledgedAlerts[home.id] = alerts.length;
        } catch (error) {
            unacknowledgedAlerts[home.id] = 0;
        }
    }
}

// Renderizar casas
function renderHomes(homes) {
    const container = document.getElementById('homes-container');
    document.getElementById('empty-state').classList.add('hidden');
    
    container.innerHTML = homes.map(home => {
        const alertCount = unacknowledgedAlerts[home.id] || 0;
        
        return `
            <div class="card">
                <div class="card-header">
                    <div>
                        <h3 class="card-title">${home.name}</h3>
                        ${alertCount > 0 ? `
                            <span class="badge badge-danger badge-circle" title="${alertCount} alerta(s) não lido(s)">
                                ${alertCount}
                            </span>
                        ` : ''}
                    </div>
                </div>
                <div class="card-body">
                    <p class="card-location">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                            <circle cx="12" cy="10" r="3"/>
                        </svg>
                        ${home.address}
                    </p>
                    <p class="card-info"><strong>Sensores Instalados:</strong> ${home.sensorCount}</p>
                </div>
                <div class="card-footer">
                    <button class="btn btn-outline" onclick="viewHomeDetails('${home.id}')" style="flex: 1;">
                        Ver Detalhes
                    </button>
                    <button class="btn btn-danger" onclick="deleteHome('${home.id}', '${home.name}')">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// Contar sensores (simplificado - poderia ser carregado da API)
// Substitua a função antiga por esta versão real
async function getSensorsCount(homeId) {
    try {
        const sensors = await api.getSensorsByHome(homeId);
        return sensors.length;
    } catch (error) {
        console.error(`Erro ao obter sensores para a casa ${homeId}:`, error);
        return 0; // Retorno seguro em caso de erro
    }
}

// Ver detalhes da casa
function viewHomeDetails(homeId) {
    window.location.href = `home-details.html?id=${homeId}`;
}

// Eliminar casa
async function deleteHome(homeId, homeName) {
    if (!confirm(`Tem certeza que deseja eliminar "${homeName}"?\n\nTodos os sensores e alertas serão removidos.`)) {
        return;
    }
    
    try {
        await api.deleteHome(homeId);
        showMessage('Casa eliminada com sucesso', 'success');
        loadDashboard();
    } catch (error) {
        showMessage('Erro ao eliminar casa: ' + error.message, 'error');
    }
}

// Modal
function showAddHomeModal() {
    document.getElementById('add-home-modal').classList.remove('hidden');
}

function closeAddHomeModal() {
    document.getElementById('add-home-modal').classList.add('hidden');
    document.getElementById('add-home-form').reset();
}

// Adicionar casa
document.getElementById('add-home-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const data = {
        userId: user.userId,
        name: document.getElementById('home-name').value,
        address: document.getElementById('home-address').value,
        latitude: parseFloat(document.getElementById('home-latitude').value),
        longitude: parseFloat(document.getElementById('home-longitude').value),
        area: parseFloat(document.getElementById('home-area').value),
        status: 'Active'
    };
    
    try {
        await api.createHome(data);
        showMessage('Casa criada com sucesso', 'success');
        closeAddHomeModal();
        loadDashboard();
    } catch (error) {
        showMessage('Erro ao criar casa: ' + error.message, 'error');
    }
});

// Logout
function logout() {
    if (confirm('Tem certeza que deseja sair?')) {
        api.logout();
        window.location.href = 'index.html';
    }
}

// Utilidades
function showLoading() {
    document.getElementById('loading').classList.remove('hidden');
    document.getElementById('homes-container').classList.add('hidden');
}

function hideLoading() {
    document.getElementById('loading').classList.add('hidden');
    document.getElementById('homes-container').classList.remove('hidden');
}

function showEmptyState() {
    document.getElementById('empty-state').classList.remove('hidden');
    document.getElementById('homes-container').classList.add('hidden');
}

function showMessage(message, type = 'error') {
    const container = document.getElementById('message-container');
    const alertClass = type === 'error' ? 'alert-error' : type === 'success' ? 'alert-success' : `alert-${type}`;
    
    container.innerHTML = `
        <div class="alert ${alertClass}">
            ${message}
        </div>
    `;
    
    setTimeout(() => {
        container.innerHTML = '';
    }, 5000);
}

// Inicializar
loadDashboard();