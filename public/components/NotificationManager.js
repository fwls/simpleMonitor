// 通知渠道管理组件
const NotificationManager = ({ notifications, refreshData }) => {
    const [modalVisible, setModalVisible] = React.useState(false);
    const [editingNotification, setEditingNotification] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [form] = antd.Form.useForm();

    const handleAdd = () => {
        setEditingNotification(null);
        form.resetFields();
        setModalVisible(true);
    };

    const handleEdit = (record) => {
        setEditingNotification(record);
        form.setFieldsValue({
            ...record,
            ...record.config
        });
        setModalVisible(true);
    };

    const handleSubmit = async (values) => {
        setLoading(true);
        try {
            const config = {
                smtpHost: values.smtpHost,
                smtpPort: values.smtpPort,
                smtpUser: values.smtpUser,
                smtpPass: values.smtpPass,
                recipients: values.recipients,
                url: values.url,
                headers: values.headers
            };

            const data = {
                name: values.name,
                type: values.type,
                config: config,
                active: values.active
            };

            if (editingNotification) {
                await api.put(`/notifications/${editingNotification.id}`, data);
                antd.message.success('更新成功');
            } else {
                await api.post('/notifications', data);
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
            await api.delete(`/notifications/${id}`);
            antd.message.success('删除成功');
            refreshData();
        } catch (error) {
            antd.message.error('删除失败');
        }
    };

    const handleTest = async (id) => {
        try {
            await api.post(`/notifications/${id}/test`);
            antd.message.success('测试通知已发送');
        } catch (error) {
            antd.message.error('发送失败: ' + (error.response?.data?.message || error.message));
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
            title: '类型',
            dataIndex: 'type',
            key: 'type',
            render: (type) =>
                React.createElement(antd.Tag, {
                    icon: type === 'email' ? React.createElement(icons.MailOutlined) : React.createElement(icons.LinkOutlined),
                    color: 'blue'
                }, type === 'email' ? '邮件' : 'Webhook')
        },
        {
            title: '配置信息',
            key: 'config',
            render: (_, record) => {
                const config = typeof record.config === 'string'
                    ? JSON.parse(record.config)
                    : record.config;
                return React.createElement(antd.Typography.Text, {
                    type: 'secondary',
                    ellipsis: true,
                    style: { maxWidth: 300 }
                }, record.type === 'email' ? config.smtpUser : config.url);
            }
        },
        {
            title: '操作',
            key: 'action',
            width: 180,
            render: (_, record) =>
                React.createElement(antd.Space, { size: 'small' },
                    React.createElement(antd.Tooltip, { title: '测试' },
                        React.createElement(antd.Button, {
                            type: 'text',
                            icon: React.createElement(icons.MailOutlined),
                            onClick: () => handleTest(record.id)
                        })
                    ),
                    React.createElement(antd.Button, {
                        type: 'text',
                        icon: React.createElement(icons.EditOutlined),
                        onClick: () => handleEdit(record)
                    }),
                    React.createElement(antd.Popconfirm, {
                        title: '确定要删除这个通知渠道吗？',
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

    const NotificationModal = () =>
        React.createElement(antd.Modal, {
            title: editingNotification ? '编辑通知渠道' : '添加通知渠道',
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
                }, editingNotification ? '更新' : '创建')
            ],
            width: 600
        },
            React.createElement(antd.Form, {
                form: form,
                layout: 'vertical',
                onFinish: handleSubmit
            },
                React.createElement(antd.Form.Item, {
                    name: 'name',
                    label: '渠道名称',
                    rules: [{ required: true, message: '请输入渠道名称' }]
                },
                    React.createElement(antd.Input, { placeholder: '例如: 运维邮箱' })
                ),
                React.createElement(antd.Form.Item, {
                    name: 'type',
                    label: '渠道类型',
                    rules: [{ required: true, message: '请选择渠道类型' }]
                },
                    React.createElement(antd.Select, { placeholder: '选择类型' },
                        React.createElement(antd.Select.Option, { value: 'email' }, '邮件'),
                        React.createElement(antd.Select.Option, { value: 'webhook' }, 'Webhook')
                    )
                ),
                React.createElement(antd.Form.Item, {
                    noStyle: true,
                    shouldUpdate: (prevValues, currentValues) => prevValues.type !== currentValues.type
                },
                    ({ getFieldValue }) => {
                        const type = getFieldValue('type');
                        return type === 'email'
                            ? React.createElement(React.Fragment, null,
                                React.createElement(antd.Form.Item, {
                                    name: 'smtpHost',
                                    label: 'SMTP服务器',
                                    rules: [{ required: true, message: '请输入SMTP服务器' }]
                                },
                                    React.createElement(antd.Input, { placeholder: 'smtp.example.com' })
                                ),
                                React.createElement(antd.Row, { gutter: 16 },
                                    React.createElement(antd.Col, { span: 12 },
                                        React.createElement(antd.Form.Item, {
                                            name: 'smtpPort',
                                            label: 'SMTP端口',
                                            initialValue: 587
                                        },
                                            React.createElement(antd.InputNumber, { min: 1, max: 65535, style: { width: '100%' } })
                                        )
                                    ),
                                    React.createElement(antd.Col, { span: 12 },
                                        React.createElement(antd.Form.Item, {
                                            name: 'smtpUser',
                                            label: 'SMTP用户',
                                            rules: [{ required: true, message: '请输入SMTP用户' }]
                                        },
                                            React.createElement(antd.Input, { placeholder: 'user@example.com' })
                                        )
                                    )
                                ),
                                React.createElement(antd.Form.Item, {
                                    name: 'smtpPass',
                                    label: 'SMTP密码',
                                    rules: [{ required: true, message: '请输入SMTP密码' }]
                                },
                                    React.createElement(antd.Input.Password, { placeholder: '请输入SMTP密码' })
                                ),
                                React.createElement(antd.Form.Item, {
                                    name: 'recipients',
                                    label: '收件人',
                                    rules: [{ required: true, message: '请输入收件人' }],
                                    tooltip: '多个收件人用逗号分隔'
                                },
                                    React.createElement(antd.Input, { placeholder: 'admin@example.com, ops@example.com' })
                                )
                            )
                            : React.createElement(React.Fragment, null,
                                React.createElement(antd.Form.Item, {
                                    name: 'url',
                                    label: 'Webhook URL',
                                    rules: [{ required: true, message: '请输入Webhook URL' }]
                                },
                                    React.createElement(antd.Input, {
                                        placeholder: 'https://example.com/webhook',
                                        prefix: React.createElement(icons.LinkOutlined)
                                    })
                                ),
                                React.createElement(antd.Form.Item, {
                                    name: 'headers',
                                    label: '请求头 (JSON格式)',
                                    tooltip: '可选，格式: {"Authorization": "Bearer token"}'
                                },
                                    React.createElement(antd.Input.TextArea, {
                                        rows: 3,
                                        placeholder: '{"Authorization": "Bearer token"}',
                                        style: { fontFamily: 'monospace' }
                                    })
                                )
                            );
                    }
                ),
                React.createElement(antd.Form.Item, {
                    name: 'active',
                    label: '启用',
                    valuePropName: 'checked',
                    initialValue: true
                },
                    React.createElement(antd.Switch, null)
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
            React.createElement(antd.Typography.Title, { level: 3, style: { margin: 0 } }, '通知渠道管理'),
            React.createElement(antd.Button, {
                type: 'primary',
                icon: React.createElement(icons.PlusOutlined),
                onClick: handleAdd
            }, '添加通知渠道')
        ),
        React.createElement(antd.Card, null,
            React.createElement(antd.Table, {
                columns,
                dataSource: notifications || [],
                rowKey: 'id',
                pagination: { pageSize: 10 }
            })
        ),
        NotificationModal()
    );
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.NotificationManager = NotificationManager;
