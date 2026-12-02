<template>
    <div class="w-[1200px] mx-auto flex mt-10">
        <Conversations @onGetRole="getRole" />
        <Bubble :list="list" @onSendMessage="sendMessage" />
    </div>
</template>
<script setup lang="ts">
import Conversations from './components/Conversations.vue';
import Bubble from './components/Bubble.vue';
import { useUserStore } from '@/stores/user';
import { onMounted, ref } from 'vue';
import { getChatHistory } from '@/apis/chat';
import type { ChatDto, ChatMessage, ChatMessageList, ChatRoleType } from '@en/common/chat';
import { sse, CHAT_URL } from '@/apis/sse/index.ts';
import chat from '@/router/chat/index.ts';

const useStore = useUserStore()
const userId = useStore.user?.id

const role = ref<ChatRoleType>('normal')//存储角色


const list = ref<ChatMessageList>([])

//emits role事件,动态获取历史记录
const getRole = async (roleTemp: ChatRoleType) => {
    role.value = roleTemp
    const res = await getChatHistory(userId!, roleTemp)
    list.value = res.data
}

const sendMessage = (message: string, deepThink: boolean, webSearch: boolean) => {
    list.value.push({ role: 'human', content: message, type: 'chat' })
    list.value.push({ role: 'ai', content: '', type: 'chat' })
    sse<ChatMessage, ChatDto>(CHAT_URL, 'POST', {
        role: role.value, content: message, userId: userId!, deepThink, webSearch
    }, (data) => {
        if (data.type === 'reasoning') {
            list.value[list.value.length - 1]!.reasoning += data.content
        }
        if (data.type === 'chat') {
            list.value[list.value.length - 1]!.content += data.content
        }
    })
}

onMounted(() => {
    getChatHistory(userId!, 'normal')
})


</script>