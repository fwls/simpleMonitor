// 组件加载器
const ComponentLoader = {
    loadedComponents: new Set(),
    loadingPromises: {},

    async loadComponent(name) {
        if (this.loadedComponents.has(name)) {
            return Promise.resolve();
        }

        if (this.loadingPromises[name]) {
            return this.loadingPromises[name];
        }

        const promise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = `./components/${name}.js`;
            script.onload = () => {
                this.loadedComponents.add(name);
                delete this.loadingPromises[name];
                resolve();
            };
            script.onerror = (error) => {
                delete this.loadingPromises[name];
                reject(error);
            };
            document.head.appendChild(script);
        });

        this.loadingPromises[name] = promise;
        return promise;
    },

    async loadComponents(names) {
        const promises = names.map(name => this.loadComponent(name));
        return Promise.all(promises);
    },

    getComponent(name) {
        return window.MonitorAppComponents?.[name];
    }
};

// 导出到全局
window.ComponentLoader = ComponentLoader;
