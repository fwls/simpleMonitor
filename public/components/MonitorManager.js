// 增强版监控管理组件 - 支持SSL证书监控
const MonitorManager = ({ monitors, refreshData }) => {
    const [modalVisible, setModalVisible] = React.useState(false);
    const [editingMonitor, setEditingMonitor] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [historyVisible, setHistoryVisible] = React.useState(false);
    const [triggersVisible, setTriggersVisible] = React.useState(false);
    const [triggerModalVisible, setTriggerModalVisible] = React.useState(false);
    const [selectedMonitor, setSelectedMonitor] = React.useState(null);
    const [monitorHistory, setMonitorHistory] = React.useState([]);
    const [monitorTriggers, setMonitorTriggers] = React.useState([]);
    const [notifications, setNotifications] = React.useState([]);
    const [triggerLoading, setTriggerLoading] = React.useState(false);
    const [monitorType, setMonitorType] = React.useState('api');
    const [form] = antd.Form.useForm();
    const [triggerForm] = antd.Form.useForm();

    // 加载通知渠道
    React.useEffect(() => {
        const loadNotifications = async () => {
            try {
                const response = await api.get('/notifications');
                setNotifications(response.data);
            } catch (error) {
                console.error('加载通知渠道失败:', error);
            }
        };
        loadNotifications();
    }, []);

    const handleAddTrigger = async () => {
        triggerForm.resetFields();
        setTriggerModalVisible(true);
    };

    const handleSubmitTrigger = async (values) => {
        setTriggerLoading(true);
        try {
            const data = {
                name: values.name,
                monitor_id: selectedMonitor?.id,
                type: values.type || 'simple',
                condition: values.condition,
                threshold: values.threshold,
                advanced_expression: values.advanced_expression,
                consecutive_failures: values.consecutive_failures || 1,
                active: true,
                notification_ids: values.notification_ids || []
            };
            await api.post('/triggers', data);
            antd.message.success('创建触发器成功');
            setTriggerModalVisible(false);
            // 重新加载触发器列表
            showTriggers(selectedMonitor);
        } catch (error) {
            antd.message.error(error.response?.data?.message || '创建失败');
        } finally {
            setTriggerLoading(false);
        }
    };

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

    const showTriggers = async (record) => {
        setSelectedMonitor(record);
        setTriggersVisible(true);
        try {
            const response = await api.get(`/monitors/${record.id}/triggers`);
            setMonitorTriggers(response.data);
        } catch (error) {
            antd.message.error('获取触发器失败');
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
            title: '触发器',
            key: 'triggers',
            render: (_, record) => {
                const triggerCount = record.trigger_count || 0;
                return React.createElement(
                    antd.Tag,
                    {
                        color: triggerCount > 0 ? 'blue' : 'default',
                        style: { cursor: 'pointer' },
                        onClick: () => showTriggers(record)
                    },
                    triggerCount > 0 ? `${triggerCount}个` : '无',
                    triggerCount === 0 && React.createElement(icons.PlusOutlined, { style: { marginLeft: 4 } })
                );
            }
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

    const TriggersDrawer = () =>
        React.createElement(antd.Drawer, {
            title: `${selectedMonitor?.name} - 触发器管理`,
            placement: 'right',
            width: 600,
            open: triggersVisible,
            onClose: () => setTriggersVisible(false),
            extra: React.createElement(antd.Button, {
                type: 'primary',
                icon: React.createElement(icons.PlusOutlined),
                onClick: handleAddTrigger
            }, '添加触发器')
        },
            React.createElement('div', { style: { marginBottom: 16 } },
                React.createElement(antd.Alert, {
                    message: '提示',
                    description: `当前监控有 ${monitorTriggers.length} 个触发器。点击"添加触发器"可以创建新的触发器。`,
                    type: 'info',
                    showIcon: true
                })
            ),
            monitorTriggers.length > 0
                ? React.createElement(antd.Table, {
                    columns: [
                        {
                            title: '名称',
                            dataIndex: 'name',
                            key: 'name',
                            ellipsis: true
                        },
                        {
                            title: '类型',
                            dataIndex: 'type',
                            key: 'type',
                            render: (type) => React.createElement(antd.Tag, {
                                color: type === 'simple' ? 'blue' : 'purple'
                            }, type === 'simple' ? '简单模式' : '高级模式')
                        },
                        {
                            title: '条件',
                            dataIndex: 'condition',
                            key: 'condition',
                            ellipsis: true,
                            render: (condition, record) => {
                                if (record.type === 'simple') {
                                    const conditionMap = {
                                        'status_code_eq': '状态码等于',
                                        'status_code_ne': '状态码不等于',
                                        'status_code_gt': '状态码大于',
                                        'status_code_ge': '状态码大于等于',
                                        'status_code_le': '状态码小于等于',
                                        'status_code_lt': '状态码小于',
                                        'response_time_gt': '响应时间大于',
                                        'response_time_ge': '响应时间大于等于',
                                        'status_eq_failure': '状态为失败',
                                        'status_eq_success': '状态为成功'
                                    };
                                    return `${conditionMap[condition] || condition} ${record.threshold || ''}`;
                                } else {
                                    return '自定义表达式';
                                }
                            }
                        },
                        {
                            title: '状态',
                            dataIndex: 'active',
                            key: 'active',
                            render: (active) => React.createElement(antd.Tag, {
                                color: active ? 'success' : 'default'
                            }, active ? '运行中' : '已暂停')
                        },
                        {
                            title: '通知渠道',
                            dataIndex: 'notifications',
                            key: 'notifications',
                            render: (notifications) => {
                                if (!notifications || notifications.length === 0) {
                                    return React.createElement(antd.Typography.Text, { type: 'secondary' }, '无');
                                }
                                return React.createElement(antd.Space, null,
                                    notifications.slice(0, 2).map(n =>
                                        React.createElement(antd.Tag, { key: n.id, color: 'cyan' }, n.name)
                                    ),
                                    notifications.length > 2 &&
                                        React.createElement(antd.Tag, { color: 'default' },
                                            `+${notifications.length - 2}`
                                        )
                                );
                            }
                        }
                    ],
                    dataSource: monitorTriggers,
                    rowKey: 'id',
                    pagination: false,
                    size: 'small',
                    scroll: { x: true }
                })
                : React.createElement(antd.Empty, {
                    description: '暂无触发器',
                    image: antd.Empty.PRESENTED_IMAGE_SIMPLE
                })
        );

    const TriggerCreateModal = () =>
        React.createElement(antd.Modal, {
            title: '添加触发器',
            open: triggerModalVisible,
            onCancel: () => setTriggerModalVisible(false),
            footer: [
                React.createElement(antd.Button, {
                    key: 'cancel',
                    onClick: () => setTriggerModalVisible(false)
                }, '取消'),
                React.createElement(antd.Button, {
                    key: 'submit',
                    type: 'primary',
                    loading: triggerLoading,
                    onClick: () => triggerForm.submit()
                }, '创建')
            ],
            width: 600
        },
            React.createElement(antd.Form, {
                form: triggerForm,
                layout: 'vertical',
                onFinish: handleSubmitTrigger
            },
                React.createElement(antd.Alert, {
                    message: '提示',
                    description: `为监控"${selectedMonitor?.name}"创建触发器，当监控满足条件时发送告警。`,
                    type: 'info',
                    showIcon: true,
                    style: { marginBottom: 16 }
                }),
                React.createElement(antd.Form.Item, {
                    name: 'name',
                    label: '触发器名称',
                    rules: [{ required: true, message: '请输入触发器名称' }],
                    initialValue: `${selectedMonitor?.name}告警触发器`
                },
                    React.createElement(antd.Input, { placeholder: '例如: API失败告警' })
                ),
                React.createElement(antd.Row, { gutter: 16 },
                    React.createElement(antd.Col, { span: 12 },
                        React.createElement(antd.Form.Item, {
                            name: 'type',
                            label: '触发器类型',
                            initialValue: 'simple'
                        },
                            React.createElement(antd.Select, {
                                onChange: (value) => {
                                    if (value === 'advanced') {
                                        triggerForm.setFieldsValue({
                                            condition: undefined,
                                            threshold: undefined
                                        });
                                    } else {
                                        triggerForm.setFieldsValue({
                                            advanced_expression: undefined
                                        });
                                    }
                                }
                            },
                                React.createElement(antd.Select.Option, { value: 'simple' }, '简单模式'),
                                React.createElement(antd.Select.Option, { value: 'advanced' }, '高级模式')
                            )
                        )
                    ),
                    React.createElement(antd.Col, { span: 12 },
                        React.createElement(antd.Form.Item, {
                            name: 'consecutive_failures',
                            label: '连续失败次数',
                            initialValue: 1,
                            tooltip: '连续几次失败后才触发告警'
                        },
                            React.createElement(antd.InputNumber, {
                                min: 1,
                                max: 10,
                                style: { width: '100%' }
                            })
                        )
                    )
                ),
                React.createElement(antd.Form.Item, {
                    noStyle: true,
                    shouldUpdate: (prevValues, currentValues) =>
                        prevValues.type !== currentValues.type
                },
                    ({ getFieldValue }) =>
                        getFieldValue('type') === 'simple'
                            ? React.createElement(React.Fragment, null,
                                React.createElement(antd.Row, { gutter: 16 },
                                    React.createElement(antd.Col, { span: 12 },
                                        React.createElement(antd.Form.Item, {
                                            name: 'condition',
                                            label: '触发条件',
                                            rules: [{ required: true, message: '请选择触发条件' }],
                                            initialValue: 'status_eq_failure'
                                        },
                                            React.createElement(antd.Select, null,
                                                React.createElement(antd.Select.Option.Group, { label: 'HTTP监控' },
                                                    React.createElement(antd.Select.Option, { value: 'status_eq_failure' }, '状态为失败'),
                                                    React.createElement(antd.Select.Option, { value: 'status_eq_success' }, '状态为成功'),
                                                    React.createElement(antd.Select.Option, { value: 'status_code_eq' }, '状态码等于'),
                                                    React.createElement(antd.Select.Option, { value: 'status_code_ne' }, '状态码不等于'),
                                                    React.createElement(antd.Select.Option, { value: 'response_time_gt' }, '响应时间大于')
                                                ),
                                                React.createElement(antd.Select.Option.Group, { label: 'SSL证书监控' },
                                                    React.createElement(antd.Select.Option, { value: 'status_code_lt' }, '证书剩余天数小于'),
                                                    React.createElement(antd.Select.Option, { value: 'status_code_le' }, '证书剩余天数小于等于')
                                                )
                                            )
                                        )
                                    ),
                                    React.createElement(antd.Col, { span: 12 },
                                        React.createElement(antd.Form.Item, {
                                            name: 'threshold',
                                            label: '阈值',
                                            tooltip: '简单模式下使用。HTTP监控填写状态码或响应时间(ms)，SSL监控填写天数（如30表示30天）'
                                        },
                                            React.createElement(antd.Input, { placeholder: '例如: 200, 5000 或 30' })
                                        )
                                    )
                                )
                            )
                            : React.createElement(antd.Form.Item, {
                                name: 'advanced_expression',
                                label: '高级表达式',
                                rules: [{ required: true, message: '请输入表达式' }],
                                tooltip: '可用变量: statusCode, responseTime, status, body'
                            },
                                React.createElement(antd.Input.TextArea, {
                                    rows: 4,
                                    placeholder: 'status === "failure" && responseTime > 5000',
                                    style: { fontFamily: 'monospace' }
                                })
                            )
                    ),
                React.createElement(antd.Form.Item, {
                    name: 'notification_ids',
                    label: '通知渠道',
                    tooltip: '选择触发告警时发送通知的渠道'
                },
                    React.createElement(antd.Select, {
                        mode: 'multiple',
                        placeholder: '请选择通知渠道',
                        style: { width: '100%' }
                    },
                        notifications.map(notif =>
                            React.createElement(antd.Select.Option, {
                                key: notif.id,
                                value: notif.id
                            },
                                React.createElement(antd.Space, null,
                                    React.createElement(icons.MailOutlined, { style: { marginRight: 8 } }),
                                    notif.name,
                                    notif.type === 'email' && React.createElement(antd.Tag, { color: 'blue', style: { marginLeft: 8 } }, '邮件'),
                                    notif.type === 'webhook' && React.createElement(antd.Tag, { color: 'purple', style: { marginLeft: 8 } }, 'Webhook')
                                )
                            )
                        )
                    )
                )
            )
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
        HistoryModal(),
        TriggersDrawer(),
        TriggerCreateModal()
    );
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.MonitorManager = MonitorManager;
