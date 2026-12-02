
//能区分对话框展示的左右,'human'|'ai' 命名符合langchain规范,便于通用
export type ChatRole = 'human'|'ai';
export type ChatRoleType = 'normal' | 'master' | 'business' | 'qilinge' | 'xiaoman'; 
//消息类型 推理/聊天
export type ChatMessageType = 'reasoning' | 'chat';


//消息类型
export type ChatMessage = {
    role: ChatRole
    content:string
    reasoning?:string //思考返回内容
    type:ChatMessageType
}

//消息类型 列表
export type ChatMessageList = ChatMessage[]

//定义左侧消息模式的对象
export type ChatMode = {
    label:string;//标签
    id:string;//id
    role:ChatRoleType;//角色
}
//左侧消息模式 列表
export type ChatModeList = ChatMode[]



//发送消息的类型
export type ChatDto = {
    deepThink:boolean;
    webSearch:boolean;
    role:ChatRoleType;//角色
    content:string;//内容
    userId:string
}


//会话隔离,查询历史记录
//通过规定,线程id = userId-role ,例如: = 123-normal
