// 增强版监控管理组件 - 支持SSL证书监控
const MonitorManager = ({ monitors, refreshData }) => {
    const [modalVisible, setModalVisible] = React.useState(false);
    const [editingMonitor, setEditingMonitor] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [historyVisible, setHistoryVisible] = React.useState(false);
    const [selectedMonitor, setSelectedMonitor] = React.useState(null);
    const [monitorHistory, setMonitorHistory] = React.useState([]);
    const [monitorType, setMonitorType] = React.useState('api');
    const [form] = antd.Form.useForm();

    const handleAdd = () => {
        setEditingMonitor(null);
        setMonitorType('api');
        form.resetFields();
        setModalVisible(true);
    };

    const handleEdit = (record) => {
        setEditingMonitor(record);
        setMonitorType(record.type);
        form.setFieldsValue({
            ...record,
            headers: record.headers ? JSON.stringify(record.headers, null, 2) : '',
            body: record.body ? JSON.stringify(record.body, null, 2) : '',
            ssl_config: record.ssl_config ? JSON.parse(record.ssl_config) : { alertDays: 30 }
        });
        setModalVisible(true);
    };

    const handleSubmit = async (values) => {
        setLoading(true);
        try {
            // 处理SSL配置
            let sslConfig = null;
            if (monitorType === 'ssl') {
                sslConfig = {
                    alertDays: values.ssl_alert_days || 30
                };
            }

            const data = {
                name: values.name,
                type: monitorType,
                url: values.url,
                interval: values.interval || 60,
                timeout: values.timeout || 10,
                active: values.active,
                ssl_config: sslConfig ? JSON.stringify(sslConfig) : null
            };

            // 对于API和状态监控，添加额外字段
            if (monitorType === 'api' || monitorType === 'status') {
                data.method = values.method || 'GET';
                data.headers = values.headers ? JSON.parse(values.headers) : null;
                data.body = values.body ? JSON.parse(values.body) : null;
                data.expected_status = values.expected_status;
                data.expected_response = values.expected_response;
            }

            if (editingMonitor) {
                await api.put(`/monitors/${editingMonitor.id}`, data);
                antd.message.success('更新成功');
            } else {
                await api.post('/monitors', data);
                antd.message.success('创建成功');
            }
            setModalVisible(false);
            refreshData();
        } catch (error) {
            antd.message.error(error.response?.data?.message || '操作失败');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        try {
            await api.delete(`/monitors/${id}`);
            antd.message.success('删除成功');
            refreshData();
        } catch (error) {
            antd.message.error('删除失败');
        }
    };

    const handleToggleStatus = async (record) => {
        try {
            await api.put(`/monitors/${record.id}`, { active: !record.active });
            antd.message.success(`${record.active ? '暂停' : '启动'}成功`);
            refreshData();
        } catch (error) {
            antd.message.error('操作失败');
        }
    };

    const handleManualCheck = async (id) => {
        try {
            await api.post(`/monitors/${id}/check`);
            antd.message.success('检查已触发');
        } catch (error) {
            antd.message.error('触发检查失败');
        }
    };

    const showHistory = async (record) => {
        setSelectedMonitor(record);
        setHistoryVisible(true);
        try {
            const response = await api.get(`/monitors/${record.id}/history?limit=50`);
            setMonitorHistory(response.data);
        } catch (error) {
            antd.message.error('获取历史记录失败');
        }
    };

    const getMonitorTypeTag = (type) => {
        const typeMap = {
            'api': { color: 'blue', text: 'API监控' },
            'status': { color: 'green', text: '状态监控' },
            'ssl': { color: 'purple', text: 'SSL证书监控' }
        };
        const config = typeMap[type] || { color: 'default', text: type };
        return React.createElement(antd.Tag, { color: config.color }, config.text);
    };

    const columns = [
        {
            title: '名称',
            dataIndex: 'name',
            key: 'name',
            render: (text, record) =>
                React.createElement(antd.Space, null,
                    React.createElement(antd.Typography.Text, { strong: true }, text),
                    !record.active && React.createElement(antd.Tag, { color: 'default' }, '已暂停')
                )
        },
        {
            title: '类型',
            dataIndex: 'type',
            key: 'type',
            render: (type) => getMonitorTypeTag(type)
        },
        {
            title: 'URL',
            dataIndex: 'url',
            key: 'url',
            ellipsis: true,
            render: (url) =>
                React.createElement(antd.Typography.Link, {
                    href: url,
                    target: '_blank',
                    ellipsis: true
                }, url)
        },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            render: (status) => {
                const statusMap = {
                    'success': { color: 'success', text: '正常' },
                    'failure': { color: 'error', text: '失败' },
                    'pending': { color: 'processing', text: '等待中' }
                };
                const config = statusMap[status] || { color: 'default', text: status };
                return React.createElement(antd.Tag, { color: config.color }, config.text);
            }
        },
        {
            title: 'SSL剩余天数',
            dataIndex: 'cert_expiration_days',
            key: 'cert_expiration_days',
            render: (days, record) => {
                if (record.type !== 'ssl' || days === null) {
                    return React.createElement(antd.Typography.Text, { type: 'secondary' }, '-');
                }
                let color = 'success';
                if (days <= 7) color = 'error';
                else if (days <= 30) color = 'warning';
                return React.createElement(antd.Tag, { color }, `${days} 天`);
            }
        },
        {
            title: '检查间隔',
            dataIndex: 'interval',
            key: 'interval',
            render: (interval) => `${interval}秒`
        },
        {
            title: '最后检查',
            dataIndex: 'last_check',
            key: 'last_check',
            render: (date) =>
                React.createElement(antd.Typography.Text, { type: 'secondary' },
                    date ? dayjs(date).format('YYYY-MM-DD HH:mm:ss') : '-'
                )
        },
        {
            title: '操作',
            key: 'action',
            width: 280,
            render: (_, record) =>
                React.createElement(antd.Space, { size: 'small' },
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(record.active ? icons.PauseCircleOutlined : icons.PlayCircleOutlined),
                        onClick: () => handleToggleStatus(record)
                    }),
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(icons.ReloadOutlined),
                        onClick: () => handleManualCheck(record.id)
                    }),
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(icons.HistoryOutlined),
                        onClick: () => showHistory(record)
                    }),
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(icons.EditOutlined),
                        onClick: () => handleEdit(record)
                    }),
                    React.createElement(antd.Popconfirm, {
                        title: '确定要删除这个监控吗？',
                        onConfirm: () => handleDelete(record.id),
                        okText: '确定',
                        cancelText: '取消'
                    },
                        React.createElement(antd.Button, {
                            type: 'text',
                            danger: true,
                            icon: React.createElement(icons.DeleteOutlined)
                        })
                    )
                )
        }
    ];

    const CreateMonitorModal = () =>
        React.createElement(antd.Modal, {
            title: editingMonitor ? '编辑监控' : '添加监控',
            open: modalVisible,
            onCancel: () => setModalVisible(false),
            footer: [
                React.createElement(antd.Button, {
                    key: 'cancel',
                    onClick: () => setModalVisible(false)
                }, '取消'),
                React.createElement(antd.Button, {
                    key: 'submit',
                    type: 'primary',
                    loading: loading,
                    onClick: () => form.submit()
                }, editingMonitor ? '更新' : '创建')
            ],
            width: 700
        },
            React.createElement(antd.Form, {
                form: form,
                layout: 'vertical',
                onFinish: handleSubmit
            },
                React.createElement(antd.Row, { gutter: 16 },
                    React.createElement(antd.Col, { span: 12 },
                        React.createElement(antd.Form.Item, {
                            name: 'name',
                            label: '监控名称',
                            rules: [{ required: true, message: '请输入监控名称' }]
                        },
                            React.createElement(antd.Input, { placeholder: '例如: SSL证书监控' })
                        )
                    ),
                    React.createElement(antd.Col, { span: 12 },
                        React.createElement(antd.Form.Item, {
                            name: 'type',
                            label: '监控类型',
                            rules: [{ required: true, message: '请选择监控类型' }]
                        },
                            React.createElement(antd.Select, {
                                placeholder: '选择类型',
                                value: monitorType,
                                onChange: setMonitorType
                            },
                                React.createElement(antd.Select.Option, { value: 'api' }, 'API监控'),
                                React.createElement(antd.Select.Option, { value: 'status' }, '状态监控'),
                                React.createElement(antd.Select.Option, { value: 'ssl' }, 'SSL证书监控')
                            )
                        )
                    )
                ),
                React.createElement(antd.Form.Item, {
                    name: 'url',
                    label: monitorType === 'ssl' ? '域名或URL' : '监控URL',
                    rules: [{ required: true, message: '请输入URL' }],
                    tooltip: monitorType === 'ssl' ? '例如: example.com 或 https://example.com' : '例如: https://example.com/api'
                },
                    React.createElement(antd.Input, {
                        placeholder: monitorType === 'ssl' ? 'example.com' : 'https://example.com/api',
                        prefix: React.createElement(icons.LinkOutlined)
                    })
                ),
                React.createElement(antd.Row, { gutter: 16 },
                    React.createElement(antd.Col, { span: 8 },
                        React.createElement(antd.Form.Item, {
                            name: 'interval',
                            label: '检查间隔(秒)',
                            initialValue: 60,
                            rules: [{ required: true, message: '请输入检查间隔' }],
                            tooltip: '多久检查一次证书状态'
                        },
                            React.createElement(antd.InputNumber, { min: 10, max: 86400, style: { width: '100%' } })
                        )
                    ),
                    React.createElement(antd.Col, { span: 8 },
                        React.createElement(antd.Form.Item, {
                            name: 'timeout',
                            label: '超时时间(秒)',
                            initialValue: 10
                        },
                            React.createElement(antd.InputNumber, { min: 1, max: 60, style: { width: '100%' } })
                        )
                    ),
                    React.createElement(antd.Col, { span: 8 },
                        monitorType === 'ssl' && React.createElement(antd.Form.Item, {
                            name: 'ssl_alert_days',
                            label: '告警阈值(天)',
                            initialValue: 30,
                            rules: [{ required: true, message: '请输入告警阈值' }],
                            tooltip: '证书剩余天数小于此值时发送告警'
                        },
                            React.createElement(antd.InputNumber, { min: 1, max: 365, style: { width: '100%' } })
                        )
                    )
                ),
                // SSL监控显示额外信息
                monitorType === 'ssl' && React.createElement(antd.Alert, {
                    message: 'SSL证书监控说明',
                    description: '系统将定期检查目标域名的SSL证书过期时间，当证书剩余天数小于告警阈值时触发告警。建议设置为证书过期前30天进行告警，以便有充足时间更新证书。',
                    type: 'info',
                    showIcon: true,
                    style: { marginBottom: 16 }
                }),
                // API和状态监控的额外字段
                (monitorType === 'api' || monitorType === 'status') && React.createElement(React.Fragment, null,
                    React.createElement(antd.Form.Item, {
                        name: 'method',
                        label: '请求方法',
                        initialValue: 'GET'
                    },
                        React.createElement(antd.Select, null,
                            React.createElement(antd.Select.Option, { value: 'GET' }, 'GET'),
                            React.createElement(antd.Select.Option, { value: 'POST' }, 'POST'),
                            React.createElement(antd.Select.Option, { value: 'PUT' }, 'PUT'),
                            React.createElement(antd.Select.Option, { value: 'DELETE' }, 'DELETE')
                        )
                    ),
                    React.createElement(antd.Form.Item, {
                        name: 'headers',
                        label: '请求头 (JSON格式)'
                    },
                        React.createElement(antd.Input.TextArea, {
                            rows: 3,
                            placeholder: '{"Authorization": "Bearer token"}',
                            style: { fontFamily: 'monospace' }
                        })
                    ),
                    React.createElement(antd.Form.Item, {
                        name: 'body',
                        label: '请求体 (JSON格式)'
                    },
                        React.createElement(antd.Input.TextArea, {
                            rows: 3,
                            placeholder: '{"key": "value"}',
                            style: { fontFamily: 'monospace' }
                        })
                    ),
                    React.createElement(antd.Row, { gutter: 16 },
                        React.createElement(antd.Col, { span: 12 },
                            React.createElement(antd.Form.Item, {
                                name: 'expected_status',
                                label: '预期状态码',
                                tooltip: '多个状态码用逗号分隔，例如: 200,201'
                            },
                                React.createElement(antd.Input, { placeholder: '200' })
                            )
                        ),
                        React.createElement(antd.Col, { span: 12 },
                            React.createElement(antd.Form.Item, {
                                name: 'expected_response',
                                label: '预期响应内容',
                                tooltip: '响应中必须包含的文本'
                            },
                                React.createElement(antd.Input, { placeholder: 'success' })
                            )
                        )
                    )
                ),
                React.createElement(antd.Form.Item, {
                    name: 'active',
                    label: '立即启动',
                    valuePropName: 'checked',
                    initialValue: true
                },
                    React.createElement(antd.Switch, null)
                )
            )
        );

    const HistoryModal = () =>
        React.createElement(antd.Modal, {
            title: `${selectedMonitor?.name} - 历史记录`,
            open: historyVisible,
            onCancel: () => setHistoryVisible(false),
            footer: [
                React.createElement(antd.Button, {
                    key: 'close',
                    onClick: () => setHistoryVisible(false)
                }, '关闭')
            ],
            width: 900
        },
            React.createElement(antd.Table, {
                columns: [
                    {
                        title: '检查时间',
                        dataIndex: 'checked_at',
                        key: 'checked_at',
                        render: (date) => dayjs(date).format('YYYY-MM-DD HH:mm:ss')
                    },
                    {
                        title: '状态',
                        dataIndex: 'status',
                        key: 'status',
                        render: (status) => {
                            const color = status === 'success' ? 'success' : 'error';
                            const text = status === 'success' ? '成功' : '失败';
                            return React.createElement(antd.Tag, { color }, text);
                        }
                    },
                    {
                        title: '响应时间(ms)',
                        dataIndex: 'response_time',
                        key: 'response_time',
                        render: (time) => time ? `${time}ms` : '-'
                    },
                    {
                        title: 'SSL剩余天数',
                        dataIndex: 'cert_expiration_days',
                        key: 'cert_expiration_days',
                        render: (days) => days ? `${days}天` : '-'
                    },
                    {
                        title: '状态码',
                        dataIndex: 'status_code',
                        key: 'status_code',
                        render: (code) => code || '-'
                    },
                    {
                        title: '错误信息',
                        dataIndex: 'error_message',
                        key: 'error_message',
                        ellipsis: true
                    }
                ],
                dataSource: monitorHistory,
                rowKey: 'id',
                pagination: { pageSize: 20 },
                scroll: { x: true },
                size: 'small'
            })
        );

    return React.createElement('div', null,
        React.createElement('div', {
            style: {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16
            }
        },
            React.createElement(antd.Typography.Title, { level: 3, style: { margin: 0 } }, '监控目标管理'),
            React.createElement(antd.Button, {
                type: 'primary',
                icon: React.createElement(icons.PlusOutlined),
                onClick: handleAdd
            }, '添加监控')
        ),
        React.createElement(antd.Card, null,
            React.createElement(antd.Table, {
                columns,
                dataSource: monitors || [],
                rowKey: 'id',
                pagination: { pageSize: 10 },
                scroll: { x: true }
            })
        ),
        CreateMonitorModal(),
        HistoryModal()
    );
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.MonitorManager = MonitorManager;
