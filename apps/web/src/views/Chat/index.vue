<template>
    <div class="w-[1200px] mx-auto flex mt-10">
        <Conversations @onGetRole="getRole" />
        <Bubble :list="list" :loading="isGenerating" @onSendMessage="sendMessage" />
    </div>
</template>
<script setup lang="ts">
import Conversations from './components/Conversations.vue';
import Bubble from './components/Bubble.vue';
import { useUserStore } from '@/stores/user';
import { onMounted, reactive, ref } from 'vue';
import { getChatHistory } from '@/apis/chat';
import type { ChatDto, ChatMessage, ChatMessageList, ChatRoleType } from '@en/common/chat';
import { sse, CHAT_URL } from '@/apis/sse/index.ts';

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

const isGenerating = ref(false)

const sendMessage = async (message: string, deepThink: boolean, webSearch: boolean) => {
    if (isGenerating.value) return

    const aiMessage = reactive<ChatMessage>({
        role: 'ai', content: '', reasoning: '', type: 'chat'
    })
    list.value.push({ role: 'human', content: message, type: 'chat' }, aiMessage)
    isGenerating.value = true

    try {
        await sse<ChatMessage, ChatDto>(CHAT_URL, 'POST', {
            role: role.value, content: message, userId: userId!, deepThink, webSearch
        }, (data) => {
            if (data.type === 'reasoning') {
                aiMessage.reasoning += data.content
            } else if (data.type === 'chat') {
                aiMessage.content += data.content
            }
        })
    } catch (error) {
        console.error(error)
        aiMessage.content += '\n\n回答中断，请重试。'
    } finally {
        isGenerating.value = false
    }
}

onMounted(() => {
    getChatHistory(userId!, 'normal')
})


</script>