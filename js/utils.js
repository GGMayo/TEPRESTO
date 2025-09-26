const WeekUtils = {
    // Devuelve el inicio de la semana (Jueves) para una fecha dada.
    getWeekStart(date = new Date()) {
        const d = new Date(date);
        const day = d.getDay(); // 0=Dom, 1=Lun, ..., 4=Jue, ..., 6=Sab
        const diff = d.getDate() - day + (day < 4 ? -3 : 4); // Ajuste para que el Jueves sea el inicio
        return new Date(d.setDate(diff));
    },

    // Devuelve el fin de la semana (Miércoles) para una fecha dada.
    getWeekEnd(date = new Date()) {
        const start = this.getWeekStart(date);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        return end;
    },

    // Obtiene el número de la semana para un préstamo.
    getWeekNumber(loanStartDate, date = new Date()) {
        const firstThursday = this.getWeekStart(new Date(loanStartDate));
        const today = new Date(date);
        const diffTime = today - firstThursday;
        const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
        return diffWeeks;
    },

    // Verifica si una fecha está en la semana actual.
    isCurrentWeek(date) {
        const today = new Date();
        const weekStart = this.getWeekStart(today);
        const weekEnd = this.getWeekEnd(today);
        const targetDate = new Date(date);
        return targetDate >= weekStart && targetDate <= weekEnd;
    },

    // Días de cobro válidos: Lunes (1), Jueves (4), Viernes (5), Sábado (6)
    isValidCollectionDay(day) {
        return [1, 4, 5, 6].includes(day);
    },

    // Devuelve el offset del día en la semana Jue-Mié (Jue=0, Vie=1, ..., Mié=6)
    getDayOffset(dayOfWeek) { // dayOfWeek: 0=Dom, 1=Lun, ..., 6=Sab
        const mapping = { 4: 0, 5: 1, 6: 2, 0: 3, 1: 4, 2: 5, 3: 6 }; // Jue, Vie, Sab, Dom, Lun, Mar, Mie
        return mapping[dayOfWeek];
    },

    // Devuelve los días de la semana actual (Jue-Mié)
    getCurrentWeekDays() {
        const weekStart = this.getWeekStart();
        const days = [];
        for (let i = 0; i < 7; i++) {
            const day = new Date(weekStart);
            day.setDate(weekStart.getDate() + i);
            days.push(day);
        }
        return days;
    },

    // Devuelve el nombre del día en español
    getDayName(date, short = false) {
        const options = { weekday: short ? 'short' : 'long' };
        let name = new Date(date).toLocaleDateString('es-ES', options);
        return name.charAt(0).toUpperCase() + name.slice(1);
    },

    // Información completa de la semana actual
    getCurrentWeekInfo() {
        const start = this.getWeekStart();
        const end = this.getWeekEnd();
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        return { start, end, days: this.getCurrentWeekDays() };
    },

    // Verifica si un préstamo ya tiene un pago registrado en la semana actual
    hasPaymentThisWeek(prestamo, registros) {
        const weekInfo = this.getCurrentWeekInfo();
        return registros.some(r => {
            if (r.idPrestamo !== prestamo.idPrestamo) return false;
            const paymentDate = new Date(r.fechaPago);
            paymentDate.setHours(0,0,0,0);
            return paymentDate >= weekInfo.start && paymentDate <= weekInfo.end;
        });
    },

    // Calcula la fecha de cobro de la semana actual para un préstamo, aplicando notas.
    getCurrentWeekDateForLoan(prestamo, notas, registros) {
        const weekInfo = this.getCurrentWeekInfo();
        const weekStart = weekInfo.start;

        // Buscar si hay una nota para este préstamo en la semana actual
        const notaSemanal = notas.find(n =>
            n.idPrestamo === prestamo.idPrestamo &&
            new Date(n.fechaSemanaInicio).getTime() === new Date(weekStart.toISOString().split('T')[0]).getTime() &&
            n.activa
        );

        const diaCobro = notaSemanal ? notaSemanal.diaTemporal : prestamo.diaCobro;
        const horarioInicio = notaSemanal ? notaSemanal.horarioTemporalInicio : prestamo.horarioInicio;
        const horarioFin = notaSemanal ? notaSemanal.horarioTemporalFin : prestamo.horarioFin;

        const dayMapping = { 1: 'Monday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday' };

        // Encontrar la fecha correcta en la semana Jue-Mié
        let collectionDate = null;
        for(const day of weekInfo.days) {
            if(day.getDay() === diaCobro % 7) { // Lunes=1, ..., Domingo=0
                collectionDate = day;
                break;
            }
        }

        if (!collectionDate) return null; // No debería pasar si dia_cobro es válido

        const [h_i, m_i, s_i] = horarioInicio.split(':');
        collectionDate.setHours(h_i, m_i, s_i);

        // Anclar la semana del préstamo al primer jueves
        const fechaPrestamoDT = new Date(prestamo.fechaPrestamo);
        const firstThursday = this.getWeekStart(fechaPrestamoDT);
        const today = new Date();
        today.setHours(0,0,0,0);

        const diffTime = today - firstThursday;
        const currentLoanWeek = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));

        const isPaidThisWeek = this.hasPaymentThisWeek(prestamo, registros);
        const expectedPaymentWeek = prestamo.semanaPagada;

        return {
            fecha: collectionDate,
            horarioInicio,
            horarioFin,
            nota: notaSemanal || null,
            semanaPagada: isPaidThisWeek,
            atrasado: !isPaidThisWeek && currentLoanWeek > expectedPaymentWeek,
        };
    }
};

// --- Helpers Adicionales ---

const formatDateES = (date, options = {}) => {
    const defaultOptions = { year: 'numeric', month: 'long', day: 'numeric', ...options };
    return new Date(date).toLocaleDateString('es-ES', defaultOptions);
};

const formatCurrency = (amount, currency = 'MXN') => {
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: currency,
    }).format(amount);
};

const LocalStorage = {
    get: (key, defaultValue = null) => {
        try {
            const item = window.localStorage.getItem(key);
            return item ? JSON.parse(item) : defaultValue;
        } catch (error) {
            console.error("Error reading from localStorage", error);
            return defaultValue;
        }
    },
    set: (key, value) => {
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.error("Error writing to localStorage", error);
        }
    },
    remove: (key) => {
        window.localStorage.removeItem(key);
    }
};

// Exponer al scope global para que otros scripts puedan usarlos
window.WeekUtils = WeekUtils;
window.formatDateES = formatDateES;
window.formatCurrency = formatCurrency;
window.LocalStorage = LocalStorage;