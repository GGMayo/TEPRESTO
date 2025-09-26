const API_BASE_URL = './api'; // Asume que la API está en la misma raíz

// --- Funciones de ayuda para conversión de casos ---

// Convierte una cadena de snake_case a camelCase
const toCamelCase = (str) => {
    return str.replace(/([-_][a-z])/ig, ($1) => {
        return $1.toUpperCase().replace('-', '').replace('_', '');
    });
};

// Convierte las claves de un objeto de snake_case a camelCase
const keysToCamelCase = (obj) => {
    if (Array.isArray(obj)) {
        return obj.map(v => keysToCamelCase(v));
    } else if (obj !== null && obj.constructor === Object) {
        return Object.keys(obj).reduce((result, key) => {
            result[toCamelCase(key)] = keysToCamelCase(obj[key]);
            return result;
        }, {});
    }
    return obj;
};

// Convierte una cadena de camelCase a snake_case
const toSnakeCase = (str) => {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
};

// Convierte las claves de un objeto de camelCase a snake_case
const keysToSnakeCase = (obj) => {
    if (Array.isArray(obj)) {
        return obj.map(v => keysToSnakeCase(v));
    } else if (obj !== null && obj.constructor === Object) {
        return Object.keys(obj).reduce((result, key) => {
            result[toSnakeCase(key)] = keysToSnakeCase(obj[key]);
            return result;
        }, {});
    }
    return obj;
};


// --- Servicio de API centralizado ---

const apiService = {
    /**
     * Realiza una solicitud a la API.
     * @param {string} endpoint - El endpoint de la API al que llamar.
     * @param {string} method - El método HTTP (GET, POST, etc.).
     * @param {object} [body=null] - El cuerpo de la solicitud para POST/PUT.
     * @param {object} [params={}] - Parámetros de consulta para la URL.
     */
    async request(endpoint, method = 'GET', body = null, params = {}) {
        const url = new URL(`${API_BASE_URL}/${endpoint}`);
        Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));

        const options = {
            method,
            headers: {},
            credentials: 'include', // ¡Importante para enviar/recibir cookies de sesión!
        };

        if (body) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(keysToSnakeCase(body));
        }

        try {
            const response = await fetch(url, options);
            const text = await response.text();

            if (!response.ok) {
                let errorData;
                try {
                    errorData = JSON.parse(text);
                } catch (e) {
                    errorData = { error: text || 'Error desconocido en el servidor.' };
                }
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }

            // Si la respuesta está vacía (ej. logout), devolver éxito
            if (!text) {
                return { success: true };
            }

            const data = JSON.parse(text);
            return keysToCamelCase(data);

        } catch (error) {
            console.error(`API Error on ${endpoint}:`, error);
            throw error;
        }
    },

    // --- Métodos específicos de la API ---

    login(usuario, password) {
        return this.request('login.php', 'POST', { usuario, password });
    },

    checkSession() {
        return this.request('check_session.php', 'GET');
    },

    logout() {
        return this.request('logout.php', 'POST');
    },

    getData() {
        return this.request('data.php', 'GET');
    },

    registerPayment(paymentData) {
        // paymentData debe contener: idPrestamo, montoPago, fechaPago
        return this.request('payments.php', 'POST', paymentData);
    },

    createNote(noteData) {
        // noteData: idCliente, idPrestamo, diaTemporal, horarioTemporalInicio, horarioTemporalFin, nota
        return this.request('notes.php', 'POST', noteData);
    },

    deleteNote(idNota) {
        return this.request('notes.php', 'DELETE', null, { id: idNota });
    }
};

// Exponer al scope global
window.apiService = apiService;