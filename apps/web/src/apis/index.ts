import axios from 'axios'
import { useUserStore } from '@/stores/user' //pinia user的
import router from '@/router' //路由
import { refreshTokenApi } from './auth' //刷新token接口
import { ElMessage } from 'element-plus' //引入element-plus的提示框
export const uploadUrl = import.meta.env.DEV ? 'http://127.0.0.1:9000' : 'http://线上地址待定'
//socket服务器地址
export const socketUrl = import.meta.env.DEV ? 'http://127.0.0.1:3000' : 'http://线上地址待定'
export const timeout = 50000
//server服务器接口
export const serverApi = axios.create({
    baseURL: '/api/v1',
    timeout,
})

let isRefreshing = false //是否正在刷新token
let requestQueue: ((newAccessToken: string | null, err?: unknown) => void)[] = [] //存储失败的请求


//请求拦截器
serverApi.interceptors.request.use(config => {
    const userStore = useUserStore()
    if (userStore.getAccessToken) {
        config.headers.Authorization = `Bearer ${userStore.getAccessToken}`
    }
    return config
})
//响应拦截器
serverApi.interceptors.response.use(res => {
    return res.data
}, async error => {
    const originalRequest = error.config
    const status = error.response?.status
    if (originalRequest?.retriesLeft > 0 && (!status || status >= 500)) {
        originalRequest.retriesLeft--
        return serverApi(originalRequest)
    }
    if(error.code === "ERR_NETWORK"){
        ElMessage.error('网络连接失败,请重试')
        return Promise.reject(error)
    }
    if (status !== 401) {
        ElMessage.error('服务器异常,请稍后再试')
        //其他code码就直接抛出异常
        return Promise.reject(error)
    }
    //下面的逻辑就是处理401的情况了
    const userStore = useUserStore()
    const accessToken = userStore.getAccessToken
    const refreshToken = userStore.getRefreshToken
    if (!accessToken || !refreshToken) {
        userStore.logout() //清空user
        ElMessage.error('登录已过期,请重新登录')
        router.replace('/') //跳转到首页
        return Promise.reject(error)
    }
    if (isRefreshing) {
        return new Promise((resolve, reject) => {
            requestQueue.push((newAccessToken, err) => {
                if (newAccessToken) {
                    originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
                    resolve(serverApi(originalRequest))
                } else {
                    reject(err)
                }
            })
        })
    }
    //刷新token调用接口
    isRefreshing = true
    try {
        const newToken = await refreshTokenApi({ refreshToken })
        if (!newToken.success) {
            throw error
        }
        //切换成功更新token到pinia中
        userStore.updateToken(newToken.data)
        const newAccessToken = newToken.data.accessToken
        requestQueue.forEach(callback => callback(newAccessToken)) //执行存储的请求
        return serverApi(originalRequest)
    } catch (err: any) {
        if (err?.response?.status === 401) {
            userStore.logout() //清空user
            ElMessage.error('登录已过期,请重新登录')
            router.replace('/') //跳转到首页
        }
        requestQueue.forEach(callback => callback(null, err)) //触发队列中的reject
        requestQueue = [] //清空队列
        return Promise.reject(err)
    } finally {
        requestQueue = [] //清空队列
        isRefreshing = false //重置刷新状态
    }
})
//ai服务器接口
export const aiApi = axios.create({
    baseURL: '/ai/v1',
    timeout,
})

aiApi.interceptors.response.use(res => {
    return res.data
})

//标准返回类型
export interface Response<T = any> {
    timestamp: string,
    path: string,
    message: string,
    code: number,
    success: boolean,
    data: T
}