/* * Sistema de Notificações em Tempo Real
 * Gere o polling de alertas e a manipulação do DOM para notificações
 */

let alertPollingInterval = null;
let lastAlertCount = 0;

/* Inicia a verificação periódica */
function startAlertPolling() {
    if (alertPollingInterval) {
        clearInterval(alertPollingInterval);
    }
    
    console.log('Sistema de notificacoes iniciado');
    
    // Verificação a cada 10 segundos
    alertPollingInterval = setInterval(async () => {
        await checkForNewAlerts();
    }, 10000);
}

/* Verifica a existência de novos alertas via API */
async function checkForNewAlerts() {
    try {
        let alerts = [];

        // Se houver um homeId global, filtra por essa casa (Home-Details)
        if (typeof window.homeId !== 'undefined' && window.homeId) {
            alerts = await api.getUnacknowledgedAlerts(window.homeId);
        } 
        // Caso contrário, procura todos os alertas do utilizador (Dashboard)
        else {
            // Assume-se que a API tem um método para obter todos os alertas do utilizador logado
            alerts = await api.getAllUnacknowledgedAlerts(); 
        }
        
        const currentAlerts = Array.isArray(alerts) ? alerts : [];
        const currentAlertCount = currentAlerts.length;

        if (currentAlertCount > lastAlertCount) {
            const novosAlertas = currentAlerts.slice(0, currentAlertCount - lastAlertCount);
            novosAlertas.forEach(alert => {
                showAlertNotification(alert);
            });
        }
        
        lastAlertCount = currentAlertCount;
        
        // Atualiza o contador se existir o elemento 'alert-count' na dashboard
        const alertElement = document.getElementById('alert-count');
        if (alertElement) {
            alertElement.textContent = currentAlertCount;
        }

    } catch (error) {
        console.error('Erro na verificacao de alertas:', error);
    }
}

/* Esta função constrói o HTML da notificação dinamicamente */
function showAlertNotification(alert) {
    let container = document.getElementById('alert-notifications-container');
    
    if (!container) {
        container = document.createElement('div');
        container.id = 'alert-notifications-container';
        container.className = 'alert-notifications-container';
        document.body.appendChild(container);
    }
    
    const notification = document.createElement('div');
    const severity = alert.severity ? alert.severity.toLowerCase() : 'info';
    notification.className = `alert-notification severity-${severity}`;
    notification.id = `notification-${alert.id}`;
    
    const icon = getSeverityIcon(alert.severity);
    
    notification.innerHTML = `
        <div class="alert-header">
            <strong>${icon} ALERTA ${alert.severity ? alert.severity.toUpperCase() : 'INFO'}</strong>
            <button class="btn-close" onclick="closeNotification('${alert.id}')" style="cursor:pointer; background:none; border:none;">&times;</button>
        </div>
        <div class="alert-body" style="margin: 10px 0;">
            <p>${alert.message}</p>
            <small>Valor: <strong>${alert.value}</strong> | Limite: ${alert.threshold}</small>
        </div>
        <div class="alert-actions" style="display: flex; justify-content: flex-end;">
            <button class="btn-sm" onclick="acknowledgeFromNotification('${alert.id}')" style="cursor:pointer; padding: 5px 10px;">Reconhecer</button>
        </div>
    `;
    
    container.appendChild(notification);
}

function closeNotification(alertId) {
    const el = document.getElementById(`notification-${alertId}`);
    if (el) el.remove();
}

async function acknowledgeFromNotification(alertId) {
    try {
        await api.acknowledgeAlert(alertId);
        closeNotification(alertId);
        // Reset count para forçar atualização correta no próximo poll
        lastAlertCount--; 
        await checkForNewAlerts();
    } catch (error) {
        console.error('Erro ao reconhecer alerta:', error);
    }
}

/* Inicialização */
window.addEventListener('DOMContentLoaded', () => {
    // Tenta encontrar o homeId. Se não encontrar, espera 1 segundo e tenta de novo.
    const checkAndStart = () => {
        if (typeof window.homeId !== 'undefined' && window.homeId) {
            console.log('ID encontrado: ' + window.homeId);
            startAlertPolling();
        } else {
            console.warn('Aguardando definição do homeId...');
            setTimeout(checkAndStart, 1000); // Tenta novamente em 1 segundo
        }
    };

    checkAndStart();
});

function getSeverityIcon(severity) {
    const icons = {
        'Info': '',
        'Aviso': '',
        'Critico': ''
    };
    return icons[severity] || '';
}

function formatTimeAgo(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}