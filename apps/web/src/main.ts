import '@/assets/base.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

import elementPlus from 'element-plus'
import 'element-plus/dist/index.css'//样式
import zhCn from 'element-plus/es/locale/lang/zh-cn'//中文包

import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'//持久化

import focusPlugin from './directives/focus'//导出时定义的default,引入时能取名
import '@/tracker'//埋点SDK: 初始化即开始上报uv/pv/event/error/performance

const app = createApp(App)

const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)
app.use(pinia)

app.use(elementPlus,{ locale: zhCn })//第二参数,使用中文包

app.use(router)

app.use(focusPlugin) //plugin: 插件

app.mount('#app')
