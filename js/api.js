// Configuracao da API
const API_BASE_URL = 'https://smarthomesapi-egggewbjc4e4debk.francecentral-01.azurewebsites.net/api';

// Classe para gerenciar chamadas à API
class ApiClient {
    constructor() {
        this.baseUrl = API_BASE_URL;
        this.token = localStorage.getItem('token');
    }

    // Obter headers com autenticacao
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };

        const currentToken = localStorage.getItem('token');
        if (currentToken) {
            headers['Authorization'] = `Bearer ${currentToken}`;
        }

        return headers;
    }

    // Fazer request generico
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;

        this.token = localStorage.getItem('token');

        const config = {
            ...options,
            mode: 'cors',
            headers: this.getHeaders()
        };

        try {
            const response = await fetch(url, config);
            
            if (response.status === 204) {
                return { success: true };
}
            // Se 401, redirecionar para login
            if (response.status === 401) {
                this.logout();
                window.location.href = '/index.html';
                return null;
            }

            // Se erro, lancar excecao
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Erro na API');
            }

            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // GET
    async get(endpoint) {
        return this.request(endpoint, {
            method: 'GET'
        });
    }

    // POST
    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    // PUT
    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    // DELETE
    async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }

    async patch(endpoint, data = {}) {
    return this.request(endpoint, {
        method: 'PATCH',
        body: JSON.stringify(data)
    });
}

    // Autenticacao
    setToken(token) {
        this.token = token;
        localStorage.setItem('token', token);
    }

    logout() {
        this.token = null;
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    }

    // Verificar se esta autenticado
    isAuthenticated() {
        return !!this.token;
    }

    // --- Endpoints de Auth ---
    async register(fullName, email, password) {
        const response = await this.post('/Auth/register', {
            fullName,
            email,
            password
        });
        this.setToken(response.token);
        localStorage.setItem('user', JSON.stringify(response));
        return response;
    }

    async login(email, password) {
        const response = await this.post('/Auth/login', {
            email,
            password
        });
        this.setToken(response.token);
        localStorage.setItem('user', JSON.stringify(response));
        return response;
    }

    // --- Endpoints de Homes ---
    async getHomes() {
        return this.get('/Homes');
    }

    async getHome(id) {
        return this.get(`/Homes/${id}`);
    }

    async getHomeWithWeather(id) {
        return this.get(`/Homes/${id}/weather`);
    }

    async createHome(data) {
        return this.post('/Homes', data);
    }

    async updateHome(id, data) {
        return this.put(`/Homes/${id}`, data);
    }

    async deleteHome(id) {
        return this.delete(`/Homes/${id}`);
    }

    // --- Endpoints de Sensors ---
    async getSensors() {
        return this.get('/Sensors');
    }

    async getSensorsByHome(homeId) {
        return this.get(`/Sensors/home/${homeId}`);
    }

    async getActiveSensorsByHome(homeId) {
        return this.get(`/Sensors/home/${homeId}/active`);
    }

    async createSensor(data) {
        return this.post('/Sensors', data);
    }

    async updateSensor(id, data) {
        return this.put(`/Sensors/${id}`, data);
    }

    async deleteSensor(id) {
        return this.delete(`/Sensors/${id}`);
    }

    // --- Endpoints de Sensor Readings ---
    async getReadingsBySensor(sensorId, limit = 10) {
        return this.get(`/SensorReadings/sensor/${sensorId}?limit=${limit}`);
    }

    async getLatestReading(sensorId) {
        return this.get(`/SensorReadings/sensor/${sensorId}/latest`);
    }

    async createReading(sensorId, value) {
        return this.post('/SensorReadings', {
            sensorId,
            value
        });
    }

    // --- Endpoints de Alert Rules ---
    async getAlertRules() {
        return this.get('/AlertRules');
    }

    async getAlertRulesBySensor(sensorId) {
        return this.get(`/AlertRules/sensor/${sensorId}`);
    }

    async createAlertRule(data) {
        return this.post('/AlertRules', data);
    }

    async updateAlertRule(id, data) {
        return this.put(`/AlertRules/${id}`, data);
    }

    async deleteAlertRule(id) {
        return this.delete(`/AlertRules/${id}`);
    }

    // --- Endpoints de Alerts ---
    async getAlertsByHome(homeId, limit = 50) {
        return this.get(`/Alerts/home/${homeId}?limit=${limit}`);
    }

    async getUnacknowledgedAlerts(homeId = null) {
        const url = homeId ? `/Alerts/unacknowledged?homeId=${homeId}` : '/Alerts/unacknowledged';
        return this.get(url);
    }

    async acknowledgeAlert(id) {
        return this.patch(`/Alerts/${id}/acknowledge`);
    }
}

// Exportar instancia global
const api = new ApiClient();