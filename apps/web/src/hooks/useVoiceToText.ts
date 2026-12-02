import { ref } from 'vue'

export interface Options {
    lang?: string //语言
    continuous?: boolean//是否连续识别 默认false,没声音就自动停止,设置true就需要手动调用stop函数停止
    interimResults?: boolean//是否显示临时结果 类似SSE流输出
    maxAlternatives?: number//最大候选数 默认1,返回更多相似识别结果,比如apple,设置3就返回三个类似单词
}

let instance: SpeechRecognition | null = null

//Recognition: 识别, instance: 实例
const getInstance = (options: Options) => {
    const speechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!speechRecognition) {
        throw new Error('浏览器不支持语音识别')
    }
    //单例模式,第 1 次创建
    if (!instance) {
        const { lang = 'zh_CN', continuous = false, interimResults = false, maxAlternatives = 1 } = options
        instance = new speechRecognition()
        instance.lang = lang
        instance.continuous = continuous
        instance.interimResults = interimResults
        instance.maxAlternatives = maxAlternatives
    }

    //单例模式,已创建则返回
    return instance
}

export const useVoiceText = (options: Options) => {
    const recognition = getInstance(options)
    const isRecording = ref(false)

    //监听 '关闭'
    recognition.onend = ()=>{
        isRecording.value = false
    }

    const start = (callback?:(result:string)=>void) => {
        // console.log('useVoiceText start 被调用了')
        isRecording.value = true
        recognition.start()
        //监听 输出结果
        recognition.onresult = (event)=>{
            let fullText = ''
            for (let i = 0; i < event.results.length; i++) {
                fullText += event.results[i]?.[0]?.transcript
                
            }
            callback?.(fullText)
        }
    }

    const stop = () => {
        isRecording.value = false
        recognition.stop()
    }

    return {
        isRecording,
        start,
        stop,
    }
}