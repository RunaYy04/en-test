import { fileURLToPath, URL } from 'node:url'
import { Config } from '@en/config'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
    port: Config.ports.web,
    //代理解决'跨域','跨域问题'是浏览器特性,而请求/api是请求前端本身,前端本身 再通过 代理拦截 转发到后端,设计的'/api'相当于转发的标志
    //拦截/api开头请求[如fetch('/api/users')] , 转发给target设置的地址(后端)
    proxy:{
      '/api':{
        target: `http://localhost:${Config.ports.server}`,
        changeOrigin:true,//是否跨域,只有开了, '域名' 才会修改为target中的 
        // rewrite:(path)=>path.replace(/^\/api/,'') //后端有,不需要
      },
      '/ai':{
        target: `http://localhost:${Config.ports.ai}`,
        changeOrigin:true,
      }
    }
  },
  plugins: [
    vue(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
})
