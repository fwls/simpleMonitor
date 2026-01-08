// 触发器管理组件
const TriggerManager = ({ triggers, monitors, notifications, refreshData }) => {
    const [modalVisible, setModalVisible] = React.useState(false);
    const [editingTrigger, setEditingTrigger] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [form] = antd.Form.useForm();

    const handleAdd = () => {
        setEditingTrigger(null);
        form.resetFields();
        setModalVisible(true);
    };

    const handleEdit = (record) => {
        setEditingTrigger(record);
        form.setFieldsValue({
            ...record,
            notification_ids: record.notifications?.map(n => n.id) || []
        });
        setModalVisible(true);
    };

    const handleSubmit = async (values) => {
        setLoading(true);
        try {
            if (editingTrigger) {
                await api.put(`/triggers/${editingTrigger.id}`, values);
                antd.message.success('更新成功');
            } else {
                await api.post('/triggers', values);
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
            await api.delete(`/triggers/${id}`);
            antd.message.success('删除成功');
            refreshData();
        } catch (error) {
            antd.message.error('删除失败');
        }
    };

    const columns = [
        {
            title: '名称',
            dataIndex: 'name',
            key: 'name',
            render: (text, record) =>
                React.createElement(antd.Space, null,
                    React.createElement(antd.Typography.Text, { strong: true }, text),
                    !record.active && React.createElement(antd.Tag, { color: 'default' }, '已禁用')
                )
        },
        {
            title: '关联监控',
            dataIndex: 'monitor_id',
            key: 'monitor_id',
            render: (id) => {
                const monitor = monitors?.find(m => m.id === id);
                return monitor ? React.createElement(antd.Tag, { color: 'blue' }, monitor.name) : '-';
            }
        },
        {
            title: '类型',
            dataIndex: 'type',
            key: 'type',
            render: (type) =>
                React.createElement(antd.Tag, { color: 'purple' }, type === 'simple' ? '简单模式' : '高级模式')
        },
        {
            title: '条件',
            dataIndex: 'condition',
            key: 'condition',
            render: (condition, record) => {
                const conditionLabels = {
                    'status_code_eq': '状态码等于',
                    'status_code_ne': '状态码不等于',
                    'status_code_ge': '状态码大于等于',
                    'status_code_gt': '状态码大于',
                    'status_code_le': '状态码小于等于',
                    'status_code_lt': '状态码小于',
                    'response_time_gt': '响应时间大于',
                    'response_time_ge': '响应时间大于等于',
                    'status_eq_failure': '状态为失败',
                    'status_eq_success': '状态为成功'
                };

                return React.createElement(antd.Space, null,
                    record.type === 'simple'
                        ? React.createElement('span', null, conditionLabels[condition] || condition)
                        : React.createElement(antd.Tooltip, { title: record.advanced_expression },
                            React.createElement(antd.Typography.Text, {
                                ellipsis: true,
                                style: { maxWidth: 200 }
                            }, record.advanced_expression)
                        ),
                    record.threshold && React.createElement(antd.Tag, null, record.threshold)
                );
            }
        },
        {
            title: '连续失败',
            dataIndex: 'consecutive_failures',
            key: 'consecutive_failures',
            width: 120,
            render: (count, record) =>
                React.createElement('span', null, `${count}次 (当前: ${record.current_failures})`)
        },
        {
            title: '通知渠道',
            dataIndex: 'notifications',
            key: 'notifications',
            render: (notifList) =>
                React.createElement(antd.Space, { size: 4, wrap: true },
                    notifList?.map(n =>
                        React.createElement(antd.Tag, {
                            key: n.id,
                            icon: n.type === 'email' ? React.createElement(icons.MailOutlined) : React.createElement(icons.LinkOutlined)
                        }, n.name)
                    )
                )
        },
        {
            title: '操作',
            key: 'action',
            width: 120,
            render: (_, record) =>
                React.createElement(antd.Space, { size: 'small' },
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(icons.EditOutlined),
                        onClick: () => handleEdit(record)
                    }),
                    React.createElement(antd.Popconfirm, {
                        title: '确定要删除这个触发器吗？',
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

    const TriggerModal = () =>
        React.createElement(antd.Modal, {
            title: editingTrigger ? '编辑触发器' : '添加触发器',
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
                }, editingTrigger ? '更新' : '创建')
            ],
            width: 700
        },
            React.createElement(antd.Form, {
                form: form,
                layout: 'vertical',
                onFinish: handleSubmit
            },
                React.createElement(antd.Form.Item, {
                    name: 'name',
                    label: '触发器名称',
                    rules: [{ required: true, message: '请输入触发器名称' }]
                },
                    React.createElement(antd.Input, { placeholder: '例如: API失败告警' })
                ),
                React.createElement(antd.Form.Item, {
                    name: 'monitor_id',
                    label: '关联监控',
                    rules: [{ required: true, message: '请选择监控' }]
                },
                    React.createElement(antd.Select, { placeholder: '选择监控' },
                        monitors?.map(m =>
                            React.createElement(antd.Select.Option, { key: m.id, value: m.id }, m.name)
                        )
                    )
                ),
                React.createElement(antd.Form.Item, {
                    name: 'type',
                    label: '触发器类型',
                    initialValue: 'simple',
                    rules: [{ required: true }]
                },
                    React.createElement(antd.Radio.Group, null,
                        React.createElement(antd.Radio, { value: 'simple' }, '简单模式'),
                        React.createElement(antd.Radio, { value: 'advanced' }, '高级模式')
                    )
                ),
                React.createElement(antd.Form.Item, {
                    noStyle: true,
                    shouldUpdate: (prevValues, currentValues) => prevValues.type !== currentValues.type
                },
                    ({ getFieldValue }) => {
                        const type = getFieldValue('type');
                        return type === 'simple'
                            ? React.createElement(React.Fragment, null,
                                React.createElement(antd.Form.Item, {
                                    name: 'condition',
                                    label: '触发条件',
                                    rules: [{ required: true, message: '请选择触发条件' }]
                                },
                                    React.createElement(antd.Select, { placeholder: '选择条件' },
                                        React.createElement(antd.Select.Option, { value: 'status_code_eq' }, '状态码等于'),
                                        React.createElement(antd.Select.Option, { value: 'status_code_ne' }, '状态码不等于'),
                                        React.createElement(antd.Select.Option, { value: 'response_time_gt' }, '响应时间大于'),
                                        React.createElement(antd.Select.Option, { value: 'response_time_ge' }, '响应时间大于等于'),
                                        React.createElement(antd.Select.Option, { value: 'status_eq_failure' }, '状态为失败'),
                                        React.createElement(antd.Select.Option, { value: 'status_eq_success' }, '状态为成功'),
                                        React.createElement(antd.Select.Option, { value: 'status_code_lt' }, '证书剩余天数小于'),
                                        React.createElement(antd.Select.Option, { value: 'status_code_le' }, '证书剩余天数小于等于'),
                                        React.createElement(antd.Select.Option, { value: 'status_code_gt' }, '证书剩余天数大于')
                                    )
                                ),
                                React.createElement(antd.Form.Item, {
                                    name: 'threshold',
                                    label: '阈值',
                                    tooltip: '根据选择的条件填写对应的值。对于SSL监控，填写天数（如30表示30天）'
                                },
                                    React.createElement(antd.Input, { placeholder: '例如: 200, 1000 或 30' })
                                )
                            )
                            : React.createElement(antd.Form.Item, {
                                name: 'advanced_expression',
                                label: '高级表达式',
                                rules: [{ required: true, message: '请输入表达式' }],
                                tooltip: React.createElement('div', null,
                                    React.createElement('div', { style: { fontWeight: 'bold', marginBottom: 4 } }, '可用变量:'),
                                    React.createElement('ul', { style: { paddingLeft: 16, marginBottom: 8 } },
                                        React.createElement('li', null, 'statusCode: 状态码 或 证书天数'),
                                        React.createElement('li', null, 'responseTime: 响应时间(ms)'),
                                        React.createElement('li', null, 'status: 状态字符串 ("up" 或 "down")'),
                                        React.createElement('li', null, 'body: 响应体内容'),
                                        React.createElement('li', null, 'certInfo: 证书详细信息对象')
                                    ),
                                    React.createElement('div', { style: { fontWeight: 'bold', marginBottom: 4 } }, '使用示例:'),
                                    React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
                                        React.createElement('code', { style: { display: 'block', background: 'rgba(255,255,255,0.1)', padding: '2px 4px' } }, 'statusCode !== 200'),
                                        React.createElement('code', { style: { display: 'block', background: 'rgba(255,255,255,0.1)', padding: '2px 4px' } }, 'responseTime > 1000'),
                                        React.createElement('code', { style: { display: 'block', background: 'rgba(255,255,255,0.1)', padding: '2px 4px' } }, 'status === "down" && body.includes("Error")'),
                                        React.createElement('code', { style: { display: 'block', background: 'rgba(255,255,255,0.1)', padding: '2px 4px' } }, 'certInfo && statusCode < 7')
                                    )
                                )
                            },
                                React.createElement(antd.Input.TextArea, {
                                    rows: 4,
                                    placeholder: '例如: statusCode !== 200 || responseTime > 1000',
                                    style: { fontFamily: 'monospace' }
                                })
                            );
                    }
                ),
                React.createElement(antd.Form.Item, {
                    name: 'consecutive_failures',
                    label: '连续失败次数',
                    initialValue: 1,
                    tooltip: '连续多少次失败才触发告警'
                },
                    React.createElement(antd.InputNumber, { min: 1, max: 100, style: { width: '100%' } })
                ),
                React.createElement(antd.Form.Item, {
                    name: 'notification_ids',
                    label: '通知渠道',
                    rules: [{ required: true, message: '请选择通知渠道' }]
                },
                    React.createElement(antd.Select, { mode: 'multiple', placeholder: '选择通知渠道' },
                        notifications?.map(n =>
                            React.createElement(antd.Select.Option, { key: n.id, value: n.id }, n.name)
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
            React.createElement(antd.Typography.Title, { level: 3, style: { margin: 0 } }, '触发器管理'),
            React.createElement(antd.Button, {
                type: 'primary',
                icon: React.createElement(icons.PlusOutlined),
                onClick: handleAdd
            }, '添加触发器')
        ),
        React.createElement(antd.Card, null,
            React.createElement(antd.Table, {
                columns,
                dataSource: triggers || [],
                rowKey: 'id',
                pagination: { pageSize: 10 },
                scroll: { x: 1200 }
            })
        ),
        TriggerModal()
    );
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.TriggerManager = TriggerManager;
