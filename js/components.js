const { useState, useEffect, useMemo, useCallback, createElement: e } = React;
const { Icons, WeekUtils, apiService, formatCurrency, formatDateES } = window;

// --- Helper Components ---

const Modal = ({ children, onClose, title }) => {
    useEffect(() => {
        const handleEsc = (event) => {
            if (event.keyCode === 27) onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    return e('div', { className: "fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4" },
        e('div', { className: "bg-white rounded-lg shadow-xl w-full max-w-lg max-h-full overflow-y-auto" },
            e('div', { className: "flex justify-between items-center p-4 border-b" },
                e('h2', { className: "text-xl font-bold text-gray-800" }, title),
                e('button', { onClick: onClose, className: "text-gray-500 hover:text-gray-800" },
                    e(Icons.Close, { className: "w-6 h-6" })
                )
            ),
            e('div', { className: "p-6" }, children)
        )
    );
};

const Spinner = ({ className = 'w-8 h-8' }) => e('div', {
    className: `animate-spin rounded-full border-4 border-t-4 border-gray-200 border-t-blue-500 ${className}`
});

// --- LoginPage Component ---

const LoginPage = ({ onLoginSuccess }) => {
    const [usuario, setUsuario] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (ev) => {
        ev.preventDefault();
        setError('');
        if (!usuario || !password) {
            setError('Por favor, ingrese usuario y contraseña.');
            return;
        }
        setLoading(true);
        try {
            const data = await apiService.login(usuario, password);
            if (data.success) {
                onLoginSuccess(data.user);
            } else {
                setError(data.error || 'Credenciales incorrectas.');
            }
        } catch (err) {
            setError(err.message || 'Ocurrió un error al iniciar sesión.');
        } finally {
            setLoading(false);
        }
    };

    return e('div', { className: "min-h-screen flex items-center justify-center bg-gray-50 p-4" },
        e('div', { className: "max-w-md w-full bg-white rounded-lg shadow-md p-8" },
            e('div', { className: "text-center mb-8" },
                e('h1', { className: "text-3xl font-bold text-gray-900" }, "JIPADIGITAL"),
                e('p', { className: "text-gray-600" }, "Préstamos - Acceso a Ejecutivos")
            ),
            e('form', { onSubmit: handleSubmit },
                error && e('div', { className: "bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4" }, error),
                e('div', { className: "mb-4" },
                    e('label', { htmlFor: "usuario", className: "block text-sm font-bold text-gray-700 mb-2" }, "Usuario"),
                    e('input', {
                        type: "text", id: "usuario", value: usuario,
                        onChange: (ev) => setUsuario(ev.target.value),
                        className: "shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline",
                        disabled: loading
                    })
                ),
                e('div', { className: "mb-6" },
                    e('label', { htmlFor: "password", className: "block text-sm font-bold text-gray-700 mb-2" }, "Contraseña"),
                    e('input', {
                        type: "password", id: "password", value: password,
                        onChange: (ev) => setPassword(ev.target.value),
                        className: "shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline",
                        disabled: loading
                    })
                ),
                e('button', {
                    type: "submit",
                    className: "bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded w-full flex items-center justify-center focus:outline-none focus:shadow-outline",
                    disabled: loading
                }, loading ? e(Spinner, { className: 'w-5 h-5' }) : 'Iniciar Sesión')
            )
        )
    );
};


// --- NoteModal Component ---

const NoteModal = ({ prestamo, cliente, onClose, onNoteSaved }) => {
    const weekInfo = WeekUtils.getCurrentWeekInfo();
    const existingNote = useMemo(() => window.appData.notas.find(n => n.idPrestamo === prestamo.idPrestamo && new Date(n.fechaSemanaInicio).getTime() === new Date(weekInfo.start.toISOString().split('T')[0]).getTime()), [prestamo, weekInfo]);

    const [diaTemporal, setDiaTemporal] = useState(existingNote?.diaTemporal || prestamo.diaCobro);
    const [horarioInicio, setHorarioInicio] = useState(existingNote?.horarioTemporalInicio || prestamo.horarioInicio);
    const [horarioFin, setHorarioFin] = useState(existingNote?.horarioTemporalFin || prestamo.horarioFin);
    const [nota, setNota] = useState(existingNote?.nota || '');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (ev) => {
        ev.preventDefault();
        setError('');
        setLoading(true);
        try {
            await apiService.createNote({
                idCliente: cliente.idCliente,
                idPrestamo: prestamo.idPrestamo,
                diaTemporal: parseInt(diaTemporal, 10),
                horarioTemporalInicio: horarioInicio,
                horarioTemporalFin: horarioFin,
                nota: nota
            });
            onNoteSaved();
        } catch(err) {
            setError(err.message || 'Error al guardar la nota.');
        } finally {
            setLoading(false);
        }
    };

    const validDays = [
        { value: 1, label: 'Lunes' }, { value: 4, label: 'Jueves' },
        { value: 5, label: 'Viernes' }, { value: 6, label: 'Sábado' }
    ];

    return e(Modal, { onClose, title: "Nota de Cobro Semanal" },
        e('form', { onSubmit: handleSubmit },
            e('p', { className: "mb-4 text-sm text-gray-600" }, `Cliente: ${cliente.nombre} ${cliente.apellido}`),
            error && e('div', { className: "bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4" }, error),
            e('div', { className: "grid grid-cols-1 md:grid-cols-2 gap-4 mb-4" },
                e('div', null,
                    e('label', { className: "block text-sm font-bold text-gray-700 mb-2" }, "Día de cobro temporal"),
                    e('select', { value: diaTemporal, onChange: e => setDiaTemporal(e.target.value), className: "w-full border rounded p-2" },
                        validDays.map(day => e('option', { key: day.value, value: day.value }, day.label))
                    )
                ),
                e('div', null,
                    e('label', { className: "block text-sm font-bold text-gray-700 mb-2" }, "Horario"),
                     e('div', { className: 'flex items-center gap-2' },
                        e('input', { type: 'time', value: horarioInicio, onChange: e => setHorarioInicio(e.target.value), className: "w-full border rounded p-2" }),
                        e('span', {}, '-'),
                        e('input', { type: 'time', value: horarioFin, onChange: e => setHorarioFin(e.target.value), className: "w-full border rounded p-2" })
                    )
                )
            ),
            e('div', { className: "mb-4" },
                e('label', { className: "block text-sm font-bold text-gray-700 mb-2" }, "Nota (opcional)"),
                e('textarea', { value: nota, onChange: e => setNota(e.target.value), rows: 3, className: "w-full border rounded p-2" })
            ),
            e('div', { className: "flex justify-end gap-3" },
                e('button', { type: "button", onClick: onClose, className: "bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded" }, "Cancelar"),
                e('button', { type: "submit", disabled: loading, className: "bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded flex items-center" },
                    loading ? e(Spinner, { className: 'w-5 h-5 mr-2' }) : null,
                    "Guardar Nota"
                )
            )
        )
    );
};


// --- PaymentModal Component ---

const PaymentModal = ({ prestamo, cliente, onClose, onPaymentSuccess, onOpenNoteModal }) => {
    const { registros, notas } = window.appData;
    const collectionInfo = useMemo(() => WeekUtils.getCurrentWeekDateForLoan(prestamo, notas, registros), [prestamo, notas, registros]);

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const isLiquidado = prestamo.saldoActual <= 0;
    const hasPaidThisWeek = collectionInfo.semanaPagada;
    const pagoExacto = Math.min(prestamo.pagoSemanal, prestamo.saldoActual);

    const handlePayment = async () => {
        setError('');
        if (isLiquidado || hasPaidThisWeek) return;
        setLoading(true);
        try {
            await apiService.registerPayment({
                idPrestamo: prestamo.idPrestamo,
                montoPago: pagoExacto,
                fechaPago: new Date().toISOString().split('T')[0] // YYYY-MM-DD
            });
            onPaymentSuccess();
        } catch (err) {
            setError(err.message || 'Error al registrar el pago.');
        } finally {
            setLoading(false);
        }
    };

    const InfoRow = ({ icon, label, value }) => e('div', { className: 'flex items-center text-sm text-gray-600 mb-2' },
        e(icon, { className: 'w-5 h-5 mr-3 text-gray-500' }),
        e('span', { className: 'font-semibold w-28' }, label),
        e('span', {}, value)
    );

    return e(Modal, { onClose, title: "Registrar Pago" },
        e('div', { className: "space-y-4" },
            e('div', { className: 'p-4 bg-blue-50 rounded-lg' },
                e(InfoRow, { icon: Icons.User, label: "Cliente:", value: `${cliente.nombre} ${cliente.apellido}` }),
                e(InfoRow, { icon: Icons.Phone, label: "Teléfono:", value: e('a', { href: `tel:${cliente.telefono}`, className: 'text-blue-600 hover:underline' }, cliente.telefono) }),
                e(InfoRow, { icon: Icons.MapPin, label: "Domicilio:", value: cliente.domicilio }),
            ),
            e('div', { className: 'p-4 bg-gray-50 rounded-lg' },
                e(InfoRow, { icon: Icons.Calendar, label: "Día de Cobro:", value: `${WeekUtils.getDayName(collectionInfo.fecha)} (${formatDateES(collectionInfo.fecha, {day:'numeric', month: 'short'})})` }),
                e(InfoRow, { icon: Icons.Clock, label: "Horario:", value: `${collectionInfo.horarioInicio.slice(0,5)} - ${collectionInfo.horarioFin.slice(0,5)}` }),
                collectionInfo.nota && e('div', {className: 'mt-2 p-2 bg-yellow-100 rounded text-sm text-yellow-800 flex items-start'},
                   e(Icons.Note, {className: 'w-4 h-4 mr-2 mt-0.5 flex-shrink-0'}),
                   e('div', null,
                      e('p', {className: 'font-bold'}, 'Nota temporal aplicada.'),
                      collectionInfo.nota.nota && e('p', {}, `"${collectionInfo.nota.nota}"`)
                   )
                ),
                e('button', { onClick: onOpenNoteModal, className: "text-blue-600 hover:underline text-sm mt-3 flex items-center gap-1" }, e(Icons.Note, {className: 'w-4 h-4'}), "Cambiar día/hora para esta semana")
            ),
            e('div', { className: 'p-4 bg-green-50 rounded-lg text-center' },
                e('p', { className: "text-sm text-green-800" }, "Saldo Actual"),
                e('p', { className: "text-3xl font-bold text-green-600" }, formatCurrency(prestamo.saldoActual)),
                e('p', { className: "text-sm text-gray-600 mt-1" }, `Pago semanal: ${formatCurrency(prestamo.pagoSemanal)}`)
            ),

            error && e('div', { className: "bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded" }, error),

            isLiquidado && e('div', { className: "bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded text-center font-bold" }, "🎉 ¡Préstamo Liquidado! 🎉"),

            hasPaidThisWeek && !isLiquidado && e('div', { className: "bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded text-center flex items-center justify-center gap-2" },
                e(Icons.Warning, {className: 'w-5 h-5'}),
                e('span', {className: 'font-bold'}, "Ya se registró un pago esta semana.")
            ),

            !isLiquidado && !hasPaidThisWeek && e('div', { className: "mt-6" },
                e('p', { className: 'text-center text-gray-700 mb-2' }, 'Monto a pagar esta semana:'),
                e('p', { className: 'text-center text-4xl font-bold text-gray-800 mb-4' }, formatCurrency(pagoExacto)),
                e('button', {
                    onClick: handlePayment,
                    disabled: loading,
                    className: "w-full bg-green-500 hover:bg-green-700 text-white font-bold py-3 px-4 rounded text-lg flex items-center justify-center"
                },
                    loading ? e(Spinner, { className: 'w-6 h-6' }) : `Pagar ${formatCurrency(pagoExacto)}`
                )
            )
        )
    );
};

// --- Calendar Component ---

const Calendar = ({ data, onSelectLoan }) => {
    const [view, setView] = useState('daily'); // 'daily' or 'weekly'
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { weekInfo, dailyLoans, weeklyLoans, liquidatedLoans } = useMemo(() => {
        const weekInfo = WeekUtils.getCurrentWeekInfo();
        const activeLoans = data.prestamos.filter(p => p.saldoActual > 0);
        const liquidatedLoans = data.prestamos.filter(p => p.saldoActual <= 0);

        const loansWithCollectionInfo = activeLoans.map(p => {
            const cliente = data.clientes.find(c => c.idCliente === p.idCliente);
            const collectionInfo = WeekUtils.getCurrentWeekDateForLoan(p, data.notas, data.registros);
            return { ...p, cliente, collectionInfo };
        }).filter(p => p.collectionInfo && p.cliente);

        const dailyLoans = loansWithCollectionInfo.filter(p => {
            const collectionDate = new Date(p.collectionInfo.fecha);
            collectionDate.setHours(0,0,0,0);
            return collectionDate.getTime() === today.getTime();
        }).sort((a, b) => a.collectionInfo.horarioInicio.localeCompare(b.collectionInfo.horarioInicio));

        const weeklyLoans = weekInfo.days.map(day => {
            const dayLoans = loansWithCollectionInfo.filter(p => {
                const collectionDate = new Date(p.collectionInfo.fecha);
                collectionDate.setHours(0,0,0,0);
                const currentDay = new Date(day);
                currentDay.setHours(0,0,0,0);
                return collectionDate.getTime() === currentDay.getTime();
            }).sort((a, b) => a.collectionInfo.horarioInicio.localeCompare(b.collectionInfo.horarioInicio));
            return { date: day, loans: dayLoans };
        });

        return { weekInfo, dailyLoans, weeklyLoans, liquidatedLoans };
    }, [data]);

    const LoanCard = ({ loan }) => {
        const { cliente, collectionInfo } = loan;
        const isAtrasado = collectionInfo.atrasado;
        const isPaid = collectionInfo.semanaPagada;

        let bgColor = 'bg-white';
        if (isPaid) bgColor = 'bg-green-100';
        else if (isAtrasado) bgColor = 'bg-red-100';

        return e('div', {
                onClick: () => onSelectLoan(loan),
                className: `p-3 rounded-lg shadow-md cursor-pointer hover:shadow-lg transition-shadow ${bgColor}`
            },
            e('div', { className: 'flex justify-between items-start' },
                e('p', { className: 'font-bold text-gray-800' }, `${cliente.nombre} ${cliente.apellido}`),
                isPaid ? e('div', {className: 'flex-shrink-0 ml-2 p-1 bg-green-500 text-white rounded-full'}, e(Icons.Check, {className: 'w-4 h-4'}))
                       : isAtrasado ? e('div', {className: 'flex-shrink-0 ml-2 p-1 bg-red-500 text-white rounded-full'}, e(Icons.Warning, {className: 'w-4 h-4'}))
                       : null
            ),
            e('p', { className: 'text-sm text-gray-600' }, `Saldo: ${formatCurrency(loan.saldoActual)}`),
            e('div', { className: 'flex items-center text-sm text-gray-500 mt-2' },
                e(Icons.Clock, { className: 'w-4 h-4 mr-1' }),
                e('span', {}, `${collectionInfo.horarioInicio.slice(0,5)} - ${collectionInfo.horarioFin.slice(0,5)}`)
            )
        );
    };

    const DayColumn = ({ dayData }) => {
        const isToday = new Date(dayData.date).setHours(0,0,0,0) === today.getTime();
        const dayName = WeekUtils.getDayName(dayData.date, true);
        const isValidDay = WeekUtils.isValidCollectionDay(dayData.date.getDay() === 0 ? 7 : dayData.date.getDay());

        return e('div', { className: `p-2 rounded-lg ${isToday ? 'bg-blue-100' : 'bg-gray-100'}` },
            e('h3', { className: `font-bold text-center mb-2 ${isToday ? 'text-blue-700' : ''}` }, `${dayName} ${dayData.date.getDate()}`),
            !isValidDay && dayData.loans.length === 0 && e('p', {className: 'text-center text-xs text-gray-400 mt-4'}, 'Día no hábil'),
            e('div', { className: 'space-y-2' }, dayData.loans.map(loan => e(LoanCard, { key: loan.idPrestamo, loan })))
        );
    };

    return e('div', null,
        e('div', { className: 'flex justify-between items-center mb-4' },
            e('div', { className: 'bg-gray-200 p-1 rounded-lg' },
                e('button', { onClick: () => setView('daily'), className: `px-4 py-1 rounded-md text-sm font-semibold ${view === 'daily' ? 'bg-white shadow' : ''}` }, 'Diaria'),
                e('button', { onClick: () => setView('weekly'), className: `px-4 py-1 rounded-md text-sm font-semibold ${view === 'weekly' ? 'bg-white shadow' : ''}` }, 'Semanal')
            ),
             e('div', { className: 'p-3 rounded-lg bg-green-50 text-green-800 flex items-center gap-2' },
                e(Icons.Check, {className: 'w-5 h-5'}),
                e('span', {className: 'font-bold'}, `${liquidatedLoans.length} Cliente(s) Liquidados`)
            )
        ),
        view === 'daily' && e('div', null,
            e('h2', { className: 'text-xl font-bold mb-2' }, `Cobros para Hoy (${formatDateES(today)})`),
            dailyLoans.length > 0
                ? e('div', { className: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' }, dailyLoans.map(loan => e(LoanCard, { key: loan.idPrestamo, loan })))
                : e('p', { className: 'text-gray-500' }, 'No hay cobros programados para hoy.')
        ),
        view === 'weekly' && e('div', null,
            e('h2', { className: 'text-xl font-bold mb-2' }, `Semana del ${formatDateES(weekInfo.start, {day:'numeric', month:'short'})} al ${formatDateES(weekInfo.end, {day:'numeric', month:'short'})}`),
            e('div', { className: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3' },
                weeklyLoans.map(dayData => e(DayColumn, { key: dayData.date.toISOString(), dayData }))
            )
        )
    );
};

// --- DashboardPage Component ---

const DashboardPage = ({ user, data, onLogout, onSync }) => {
    const [loading, setLoading] = useState(false);
    const [modalState, setModalState] = useState({ type: null, data: null }); // type: 'payment' or 'note'

    const handleSync = async () => {
        setLoading(true);
        await onSync();
        setLoading(false);
    };

    const handleSelectLoan = (loan) => {
        setModalState({ type: 'payment', data: loan });
    };

    const handleOpenNoteModal = () => {
        setModalState(prev => ({ ...prev, type: 'note' }));
    };

    const handleCloseModal = () => {
        setModalState({ type: null, data: null });
    };

    const handleActionSuccess = async () => {
        handleCloseModal();
        await onSync();
    };

    const metrics = useMemo(() => {
        const weekInfo = WeekUtils.getCurrentWeekInfo();
        const activeLoans = data.prestamos.filter(p => p.saldoActual > 0);

        const loansWithStatus = activeLoans.map(p => WeekUtils.getCurrentWeekDateForLoan(p, data.notas, data.registros));

        const pagados = loansWithStatus.filter(l => l.semanaPagada).length;
        const atrasados = loansWithStatus.filter(l => l.atrasado && !l.semanaPagada).length;
        const programados = activeLoans.length;
        const pendientes = programados - pagados;

        const montoTotal = activeLoans.reduce((sum, p) => sum + p.pagoSemanal, 0);
        const pagosEstaSemana = data.registros.filter(r => {
            const paymentDate = new Date(r.fechaPago);
            return paymentDate >= weekInfo.start && paymentDate <= weekInfo.end;
        });
        const montoCobrado = pagosEstaSemana.reduce((sum, r) => sum + r.montoPago, 0);

        const liquidados = data.prestamos.length - activeLoans.length;
        const eficiencia = programados > 0 ? (pagados / programados) * 100 : 0;

        return [
            { label: 'Programados', value: programados },
            { label: 'Ya Pagaron', value: pagados, color: 'text-green-600' },
            { label: 'Pendientes', value: pendientes, color: 'text-yellow-600' },
            { label: 'Atrasados', value: atrasados, color: 'text-red-600' },
            { label: 'Monto Semanal', value: formatCurrency(montoTotal) },
            { label: 'Monto Cobrado', value: formatCurrency(montoCobrado), color: 'text-green-600' },
            { label: 'Eficiencia', value: `${eficiencia.toFixed(1)}%`, color: 'text-blue-600' },
            { label: 'Liquidados', value: liquidados },
        ];
    }, [data]);

    const MetricCard = ({ metric }) => e('div', {className: 'bg-white p-4 rounded-lg shadow'},
        e('p', {className: 'text-sm text-gray-500'}, metric.label),
        e('p', {className: `text-2xl font-bold ${metric.color || 'text-gray-900'}`}, metric.value)
    );

    return e('div', { className: 'bg-gray-100 min-h-screen' },
        e('header', { className: 'sticky top-0 bg-white shadow-md z-40' },
            e('div', { className: 'container mx-auto px-4 py-3 flex justify-between items-center' },
                e('h1', { className: 'text-xl font-bold text-gray-800' }, `Hola, ${user.nombre.split(' ')[0]}`),
                e('div', { className: 'flex items-center gap-4' },
                    e('button', { onClick: handleSync, disabled: loading, className: 'flex items-center gap-2 text-sm text-blue-600 font-semibold disabled:text-gray-400' },
                        loading ? e(Spinner, { className: 'w-5 h-5' }) : e(Icons.Sync, { className: 'w-5 h-5' }),
                        'Sincronizar'
                    ),
                    e('button', { onClick: onLogout, className: 'flex items-center gap-2 text-sm text-red-600 font-semibold' },
                        e(Icons.Logout, { className: 'w-5 h-5' }),
                        'Cerrar Sesión'
                    )
                )
            )
        ),
        e('main', { className: 'container mx-auto p-4' },
            e('div', { className: 'mb-6' },
                e('h2', { className: 'text-lg font-semibold text-gray-700 mb-2' }, 'Métricas de la Semana'),
                e('div', { className: 'grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4' },
                    metrics.map(m => e(MetricCard, { key: m.label, metric: m }))
                )
            ),
            e(Calendar, { data, onSelectLoan: handleSelectLoan })
        ),
        modalState.type === 'payment' && e(PaymentModal, {
            prestamo: modalState.data,
            cliente: modalState.data.cliente,
            onClose: handleCloseModal,
            onPaymentSuccess: handleActionSuccess,
            onOpenNoteModal: handleOpenNoteModal
        }),
        modalState.type === 'note' && e(NoteModal, {
            prestamo: modalState.data,
            cliente: modalState.data.cliente,
            onClose: handleCloseModal,
            onNoteSaved: handleActionSuccess
        })
    );
};

// --- Exportar componentes al scope global ---
window.LoginPage = LoginPage;
window.DashboardPage = DashboardPage;
window.NoteModal = NoteModal;
window.PaymentModal = PaymentModal;
window.Calendar = Calendar;