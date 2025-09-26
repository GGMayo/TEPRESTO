const { useState, useEffect, useCallback, createElement: e } = React;
const { apiService, LoginPage, DashboardPage, LocalStorage } = window;

// Simple global state holder
window.appData = {
    clientes: [],
    prestamos: [],
    registros: [],
    notas: []
};

const App = () => {
    const [user, setUser] = useState(LocalStorage.get('user'));
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [appData, setAppData] = useState(window.appData);

    const fetchAppData = useCallback(async () => {
        setError('');
        try {
            const data = await apiService.getData();
            window.appData = data; // Update global state
            setAppData(data);
        } catch (err) {
            setError('No se pudieron cargar los datos. Intente sincronizar de nuevo.');
            // If getData fails, it might be a session timeout, so log out.
            if (err.message.includes('No autorizado')) {
                handleLogout();
            }
        }
    }, []);

    useEffect(() => {
        const checkUserSession = async () => {
            setLoading(true);
            try {
                const data = await apiService.checkSession();
                if (data.isLoggedIn) {
                    setUser(data.user);
                    LocalStorage.set('user', data.user);
                    await fetchAppData();
                } else {
                    handleLogout(false); // No need to call API if session is already invalid
                }
            } catch (err) {
                setError('Error al verificar la sesión.');
                handleLogout(false);
            } finally {
                setLoading(false);
            }
        };
        checkUserSession();
    }, [fetchAppData]);

    const handleLoginSuccess = async (loggedInUser) => {
        setLoading(true);
        setUser(loggedInUser);
        LocalStorage.set('user', loggedInUser);
        await fetchAppData();
        setLoading(false);
    };

    const handleLogout = async (callApi = true) => {
        if (callApi) {
            try {
                await apiService.logout();
            } catch (err) {
                console.error("Error during API logout, clearing client-side session anyway.", err);
            }
        }
        setUser(null);
        LocalStorage.remove('user');
        window.appData = { clientes: [], prestamos: [], registros: [], notas: [] };
        setAppData(window.appData);
    };

    const handleSync = async () => {
        setLoading(true);
        await fetchAppData();
        setLoading(false);
    };


    if (loading) {
        return e('div', { className: "flex items-center justify-center min-h-screen" },
            e('div', { className: "text-center" },
                e('div', { className: "loader ease-linear rounded-full border-8 border-t-8 border-gray-200 h-32 w-32" }),
                e('p', { className: "mt-4 text-gray-600" }, user ? 'Sincronizando datos...' : 'Verificando sesión...')
            )
        );
    }

    if (error && !user) {
         return e('div', { className: "flex items-center justify-center min-h-screen" },
            e('div', { className: "text-center p-4 bg-red-100 border border-red-400 rounded" },
                e('p', {className: 'text-red-700'}, error),
                e('button', {onClick: () => { setError(''); setLoading(true); setTimeout(() => setLoading(false), 500); }, className: 'mt-4 bg-red-500 text-white font-bold py-2 px-4 rounded'}, 'Reintentar')
            )
        );
    }

    return e('div', { id: 'app-container' },
        user
            ? e(DashboardPage, { user, data: appData, onLogout: handleLogout, onSync: handleSync })
            : e(LoginPage, { onLoginSuccess: handleLoginSuccess })
    );
};

const rootElement = document.getElementById('root');
const root = ReactDOM.createRoot(rootElement);
root.render(e(App));