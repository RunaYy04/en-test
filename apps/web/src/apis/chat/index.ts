import { aiApi,type Response } from "..";
import type { ChatMessageList, ChatModeList, ChatRoleType } from "@en/common/chat";

//获取 消息模式 列表
export const getChatMode = ()=> {
    return aiApi.get('/prompt/list') as Promise<Response<ChatModeList>>
}

//获取历史记录
export const getChatHistory = (userId:string,role:ChatRoleType) => {
    return aiApi.get('/chat/history',{params:{userId,role}}) as Promise<Response<ChatMessageList>>
}