<template>
  <RouterView />
  <Search />
  <Login />
</template>

<script setup lang="ts">
import { ref, provide, watch } from 'vue';
import { RouterView } from 'vue-router'
import Search from './components/Search/index.vue';
import Login from './components/login/index.vue'
import { IS_SHOW_LOGIN } from './components/login/type';
import { useSocket } from './hooks/useSocket'
import { useUserStore } from './stores/user'
import { tracker } from '@/tracker'

provide(IS_SHOW_LOGIN,ref(false)) // 是否显示登录框 并且扩展为全局调用 默认不显示

const userStore = useUserStore()
const { connect, disconnect } = useSocket()
//登录后连接socket 退出登录/热更新后断开, 保证热更新时不断线
watch(() => userStore.user?.id, (newVal) => {
  if (newVal) {
    connect();
    tracker.setUserId(newVal); //埋点: 绑定访客与登录用户
  } else {
    disconnect();
  }
}, { immediate: true })
</script>

<style scoped></style>
