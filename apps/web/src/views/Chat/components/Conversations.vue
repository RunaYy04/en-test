<template>
    <div class="p-5 rounded-[5px] w-[256px] bg-purple-50 border border-right-1 border-t-0 border-b-0 border-l-0 border-gray-200">
        <div @click="changeActive(value)" :class="{'bg-purple-300': active === value.id}" class="rounded-[5px] p-2 transition-all duration-300" v-for="value in chatMode" :key="value.id">
            <div class="text-sm  cursor-pointer p-2 px-4 text-gray-700">
                {{ value.label }}
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { getChatMode } from '@/apis/chat';
import type { ChatMode, ChatModeList } from '@en/common/chat';
import { onMounted, ref } from 'vue';

const emits = defineEmits(['onGetRole'])//派发role事件
const chatMode = ref<ChatModeList>([]) 
const active = ref< string | null>(null) //当前激活id 
const changeActive = (value:ChatMode)=>{
    active.value = value.id
    emits('onGetRole',value.role)//派发role
}
const getChatModeList = async ()=>{
    const res = await getChatMode()
    chatMode.value = res.data
    active.value = res.data[0]!.id
    emits('onGetRole',res.data[0]!.role)//派发role
}

onMounted(()=>{
    getChatModeList()
})
</script>