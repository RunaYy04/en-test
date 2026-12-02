import type { Token } from "@en/common/user";
import axios from "axios";
import type { Response } from "..";

const refreshServer = axios.create({
    baseURL: '/api/v1',
    timeout: 50000
})

refreshServer.interceptors.response.use(res => {
    return res.data
})

export const refreshTokenApi = (data:Omit<Token, 'accessToken'>)=>{
    return refreshServer.post('/user/refresh-token', data) as Promise<Response<Token>>
}