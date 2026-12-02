import { IS_SHOW_LOGIN } from "@/components/login/type"
import { inject, ref } from "vue"
import { useUserStore } from "@/stores/user"
import router from "@/router"


export const useLogin = ()=>{
    const UserStore = useUserStore()

    const isShowLogin = inject(IS_SHOW_LOGIN,ref(false))
    const login = ()=>{
        return new Promise((resolve,reject)=>{
            if(UserStore.getUser) {
                console.log('useLogin.login已登录')
                resolve('已登录')
            }else {
                console.log('useLogin.login未登录');
                isShowLogin.value = true
                reject('登录成功')
            }
        })
    }
    const hideLogin = ()=>{
        isShowLogin.value = false;
    }
    const logout = ()=>{
        UserStore.logout()
        router.push('/')
    }
    return {
        login,
        logout,
        hideLogin
    }
}