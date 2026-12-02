import type { App, Plugin } from "vue";

//focus指令 focus:聚焦,这里是聚焦input输入框
//这里以编写vue插件形式,写完后其他页面可以直接 v-focus,名字'focus'在第8行时定义
export default {
    install(app:App) {
        //绑定全局指令  directives:指令
        app.directive('focus',{
            //mounted: DOM渲染完后挂载
            mounted(el:HTMLElement) {
                //实现聚焦
                el.focus()
            }
        })
    }
} as Plugin //声明这是个插件