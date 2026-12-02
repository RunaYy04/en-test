import { serverApi, type Response } from "..";
import type { AvatarResult, UserLogin, UserRegister,UserUpdate,WebResultUser } from '@en/common/user';

//用户登录
export const login = (data: UserLogin) => {
    return serverApi.post('/user/login',data) as Promise<Response<WebResultUser>>
}

//用户注册
export const register = (data:UserRegister) => {
    return serverApi.post('/user/regist',data) as Promise<Response<WebResultUser>>
}

//上传头像
export const uploadAvatar = (file:FormData)=>{
    return serverApi.post('/user/upload-avatar',file) as Promise<Response<AvatarResult>>
}
//更新用户信息
export const updateUser = (data:UserUpdate) =>{
    return serverApi.post('user/update-user',data) as Promise<Response<UserUpdate>>
}