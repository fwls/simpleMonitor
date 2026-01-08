// 登录表单组件
const LoginForm = ({ onLogin }) => {
    const [loading, setLoading] = React.useState(false);
    const [form] = antd.Form.useForm();

    const handleSubmit = async (values) => {
        setLoading(true);
        try {
            const response = await api.post('/auth/login', values);
            const { token, user } = response.data;
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(user));
            onLogin(user);
            antd.message.success('登录成功');
        } catch (error) {
            antd.message.error(error.response?.data?.error || '登录失败');
        } finally {
            setLoading(false);
        }
    };

    return React.createElement('div', {
        style: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }
    },
        React.createElement(antd.Card, {
            style: {
                width: 400,
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
            }
        },
            React.createElement('div', { style: { textAlign: 'center', marginBottom: 32 } },
                React.createElement(antd.Typography.Title, { level: 2, style: { margin: 0 } }, '监控系统'),
                React.createElement(antd.Typography.Text, { type: 'secondary' }, '登录管理后台')
            ),
            React.createElement(antd.Form, {
                form: form,
                onFinish: handleSubmit,
                layout: 'vertical'
            },
                React.createElement(antd.Form.Item, {
                    name: 'username',
                    label: '用户名',
                    rules: [{ required: true, message: '请输入用户名' }]
                },
                    React.createElement(antd.Input, {
                        prefix: React.createElement(icons.UserOutlined),
                        placeholder: 'admin'
                    })
                ),
                React.createElement(antd.Form.Item, {
                    name: 'password',
                    label: '密码',
                    rules: [{ required: true, message: '请输入密码' }]
                },
                    React.createElement(antd.Input.Password, {
                        prefix: React.createElement(icons.LockOutlined),
                        placeholder: 'admin123'
                    })
                ),
                React.createElement(antd.Form.Item, null,
                    React.createElement(antd.Button, {
                        type: 'primary',
                        htmlType: 'submit',
                        loading: loading,
                        block: true
                    }, '登录')
                )
            ),
            React.createElement('div', { style: { textAlign: 'center', marginTop: 16 } },
                React.createElement(antd.Typography.Text, {
                    type: 'secondary',
                    style: { fontSize: 12 }
                }, '默认账号: admin / admin123')
            )
        )
    );
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.LoginForm = LoginForm;
