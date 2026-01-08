// 主应用组件
const App = () => {
    const [user, setUser] = React.useState(null);
    const [selectedKey, setSelectedKey] = React.useState('dashboard');
    const [collapsed, setCollapsed] = React.useState(false);
    const [loading, setLoading] = React.useState(true);
    const [data, setData] = React.useState({
        monitors: [],
        triggers: [],
        notifications: [],
        alerts: []
    });
    const [wsConnected, setWsConnected] = React.useState(false);
    const [componentsLoaded, setComponentsLoaded] = React.useState(false);

    const fetchData = React.useCallback(async () => {
        try {
            const [monitorsRes, triggersRes, notificationsRes, alertsRes] = await Promise.all([
                api.get('/monitors'),
                api.get('/triggers'),
                api.get('/notifications'),
                api.get('/alerts')
            ]);

            setData({
                monitors: monitorsRes.data,
                triggers: triggersRes.data,
                notifications: notificationsRes.data,
                alerts: alertsRes.data
            });
        } catch (error) {
            console.error('Fetch data error:', error);
        }
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
        setComponentsLoaded(false);
        disconnectWebSocket();
        antd.message.success('已退出登录');
    };

    const renderContent = () => {
        const Dashboard = window.MonitorAppComponents?.Dashboard;
        const MonitorManager = window.MonitorAppComponents?.MonitorManager;
        const TriggerManager = window.MonitorAppComponents?.TriggerManager;
        const NotificationManager = window.MonitorAppComponents?.NotificationManager;

        switch (selectedKey) {
            case 'dashboard':
                return Dashboard
                    ? React.createElement(Dashboard, {
                        monitors: data.monitors,
                        alerts: data.alerts,
                        refreshData: fetchData
                    })
                    : React.createElement(antd.Spin, { size: 'large' });
            case 'monitors':
                return MonitorManager
                    ? React.createElement(MonitorManager, {
                        monitors: data.monitors,
                        refreshData: fetchData
                    })
                    : React.createElement(antd.Spin, { size: 'large' });
            case 'triggers':
                return TriggerManager
                    ? React.createElement(TriggerManager, {
                        triggers: data.triggers,
                        monitors: data.monitors,
                        notifications: data.notifications,
                        refreshData: fetchData
                    })
                    : React.createElement(antd.Spin, { size: 'large' });
            case 'notifications':
                return NotificationManager
                    ? React.createElement(NotificationManager, {
                        notifications: data.notifications,
                        refreshData: fetchData
                    })
                    : React.createElement(antd.Spin, { size: 'large' });
            default:
                return null;
        }
    };

    React.useEffect(() => {
        const savedUser = localStorage.getItem('user');
        if (savedUser) {
            setUser(JSON.parse(savedUser));
            setLoading(false);
        } else {
            // 如果没有登录，先加载 LoginForm 组件
            window.ComponentLoader.loadComponent('LoginForm').then(() => {
                setLoading(false);
            }).catch(err => {
                console.error('Failed to load LoginForm:', err);
                setLoading(false);
            });
        }
    }, []);

    React.useEffect(() => {
        if (user) {
            // 加载所有组件
            window.ComponentLoader.loadComponents([
                'Dashboard',
                'MonitorManager',
                'TriggerManager',
                'NotificationManager'
            ]).then(() => {
                setComponentsLoaded(true);
                fetchData();

                // 连接WebSocket
                connectWebSocket((message) => {
                    if (message.type === 'monitorCheck') {
                        setWsConnected(true);
                        fetchData();
                    }
                });

                return () => {
                    disconnectWebSocket();
                };
            });
        }
    }, [user, fetchData]);

    const menuItems = [
        { key: 'dashboard', icon: React.createElement(icons.DashboardOutlined), label: '仪表盘' },
        { key: 'monitors', icon: React.createElement(icons.ApiOutlined), label: '监控管理' },
        { key: 'triggers', icon: React.createElement(icons.BellOutlined), label: '触发器管理' },
        { key: 'notifications', icon: React.createElement(icons.MailOutlined), label: '通知渠道' }
    ];

    if (loading) {
        return React.createElement('div', {
            style: {
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh'
            }
        },
            React.createElement(antd.Spin, { size: 'large', tip: '加载中...' })
        );
    }

    if (!user) {
        const LoginForm = window.MonitorAppComponents?.LoginForm;
        return LoginForm
            ? React.createElement(LoginForm, { onLogin: setUser })
            : React.createElement(antd.Spin, { size: 'large', tip: '加载中...' });
    }

    return React.createElement(antd.Layout, { style: { minHeight: '100vh' } },
        React.createElement(antd.Layout.Sider, {
            collapsible: true,
            collapsed: collapsed,
            onCollapse: setCollapsed,
            theme: 'dark'
        },
            React.createElement('div', {
                style: {
                    padding: '16px',
                    textAlign: 'center',
                    color: '#fff',
                    fontSize: collapsed ? '14px' : '18px',
                    fontWeight: 'bold'
                }
            }, collapsed ? '监控' : '监控系统'),
            React.createElement(antd.Menu, {
                theme: 'dark',
                selectedKeys: [selectedKey],
                mode: 'inline',
                items: menuItems,
                onClick: ({ key }) => setSelectedKey(key)
            })
        ),
        React.createElement(antd.Layout, null,
            React.createElement(antd.Layout.Header, {
                style: {
                    background: '#fff',
                    padding: '0 24px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    boxShadow: '0 1px 4px rgba(0,21,41,0.08)'
                }
            },
                React.createElement('div', { style: { display: 'flex', alignItems: 'center' } },
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: collapsed ? React.createElement(icons.MenuUnfoldOutlined) : React.createElement(icons.MenuFoldOutlined),
                        onClick: () => setCollapsed(!collapsed),
                        style: { fontSize: 16 }
                    }),
                    React.createElement(antd.Typography.Title, {
                        level: 4,
                        style: { margin: '0 0 0 16px' }
                    }, menuItems.find(item => item.key === selectedKey)?.label)
                ),
                React.createElement(antd.Space, null,
                    React.createElement(antd.Tag, { icon: React.createElement(icons.UserOutlined) }, user.username),
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(icons.LogoutOutlined),
                        onClick: handleLogout
                    }, '退出')
                )
            ),
            React.createElement(antd.Layout.Content, {
                style: { margin: '24px', overflow: 'auto' }
            }, componentsLoaded ? renderContent() : React.createElement(antd.Spin, { size: 'large', tip: '加载组件中...' }))
        ),
        wsConnected && React.createElement('div', {
            className: 'websocket-indicator ws-connected',
            style: {
                position: 'fixed',
                bottom: 20,
                right: 20,
                padding: '8px 16px',
                borderRadius: 20,
                fontSize: 12,
                zIndex: 1000,
                background: '#f6ffed',
                color: '#52c41a',
                border: '1px solid #b7eb8f'
            }
        }, React.createElement(antd.Badge, { status: 'success', text: '实时连接' }))
    );
};

// 导出到全局
window.MonitorApp = App;
