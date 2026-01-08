// 仪表盘组件
const Dashboard = ({ monitors, alerts, refreshData }) => {
    const [stats, setStats] = React.useState({
        total: 0,
        active: 0,
        success: 0,
        failure: 0,
        uptime: 0
    });

    React.useEffect(() => {
        if (monitors) {
            setStats({
                total: monitors.length,
                active: monitors.filter(m => m.active).length,
                success: monitors.filter(m => m.status === 'success').length,
                failure: monitors.filter(m => m.status === 'failure').length,
                uptime: monitors.length > 0
                    ? (monitors.reduce((sum, m) => sum + (m.uptime || 0), 0) / monitors.length).toFixed(2)
                    : 0
            });
        }
    }, [monitors]);

    const getStatusColor = (status) => {
        switch (status) {
            case 'success': return '#52c41a';
            case 'failure': return '#ff4d4f';
            default: return '#1890ff';
        }
    };

    const StatCard = (title, value, prefix, color) =>
        React.createElement(antd.Col, { xs: 24, sm: 12, md: 6 },
            React.createElement(antd.Card, null,
                React.createElement(antd.Statistic, {
                    title,
                    value,
                    prefix,
                    valueStyle: { color }
                })
            )
        );

    const MonitorCard = (monitor) =>
        React.createElement(antd.Col, { xs: 24, sm: 12, lg: 8, xl: 6, key: monitor.id },
            React.createElement(antd.Card, {
                size: 'small',
                style: {
                    borderColor: getStatusColor(monitor.status),
                    borderWidth: 2
                }
            },
                React.createElement('div', { style: { marginBottom: 8 } },
                    React.createElement(antd.Space, {
                        direction: 'vertical',
                        size: 0,
                        style: { width: '100%' }
                    },
                        React.createElement(antd.Typography.Text, { strong: true }, monitor.name),
                        React.createElement(antd.Typography.Text, {
                            type: 'secondary',
                            ellipsis: true,
                            style: { fontSize: 12 }
                        }, monitor.url)
                    )
                ),
                React.createElement('div', {
                    style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }
                },
                    React.createElement(antd.Tag, {
                        color: monitor.status === 'success' ? 'success' : monitor.status === 'failure' ? 'error' : 'processing'
                    }, monitor.status === 'success' ? '正常' : monitor.status === 'failure' ? '异常' : '待检查'),
                    React.createElement(antd.Typography.Text, {
                        type: 'secondary',
                        style: { fontSize: 12 }
                    }, `${monitor.uptime !== undefined ? monitor.uptime : '100'}% 正常率`)
                )
            )
        );

    return React.createElement('div', null,
        React.createElement(antd.Typography.Title, { level: 3 }, '仪表盘'),
        React.createElement(antd.Row, { gutter: [16, 16], style: { marginBottom: 24 } },
            StatCard('监控总数', stats.total, React.createElement(icons.ApiOutlined), '#1890ff'),
            StatCard('运行中', stats.active, React.createElement(icons.PlayCircleOutlined), '#52c41a'),
            StatCard('成功', stats.success, React.createElement(icons.CheckCircleOutlined), '#52c41a'),
            StatCard('失败', stats.failure, React.createElement(icons.CloseCircleOutlined), '#ff4d4f')
        ),
        React.createElement(antd.Card, {
            title: '监控状态',
            extra: React.createElement(antd.Button, {
                icon: React.createElement(icons.ReloadOutlined),
                onClick: refreshData
            }, '刷新'),
            style: { marginBottom: 24 }
        },
            monitors && monitors.length > 0
                ? React.createElement(antd.Row, { gutter: [16, 16] },
                    monitors.map(monitor => MonitorCard(monitor))
                )
                : React.createElement(antd.Empty, { description: '暂无监控' })
        ),
        React.createElement(antd.Card, { title: '最近告警' },
            alerts && alerts.length > 0
                ? React.createElement(antd.Timeline, {
                    items: alerts.slice(0, 10).map(alert => ({
                        color: alert.status === 'firing' ? 'red' : 'green',
                        children: React.createElement('div', null,
                            React.createElement(antd.Typography.Text, { strong: true }, alert.message),
                            React.createElement('br'),
                            React.createElement(antd.Typography.Text, {
                                type: 'secondary',
                                style: { fontSize: 12 }
                            }, dayjs(alert.triggered_at).format('YYYY-MM-DD HH:mm:ss')),
                            React.createElement(antd.Tag, {
                                color: alert.status === 'firing' ? 'red' : 'green',
                                style: { marginLeft: 8 }
                            }, alert.status === 'firing' ? '触发中' : '已解决')
                        )
                    }))
                })
                : React.createElement(antd.Empty, { description: '暂无告警记录' })
        )
    );
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.Dashboard = Dashboard;
