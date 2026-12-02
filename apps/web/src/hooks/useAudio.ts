
export interface Options {
    rate?: number //语速0-1
    volume?: number //音量0-1
    pitch?: number //音调0-2
    lang?: string //语言
}
let instance: SpeechSynthesisUtterance | null = null
const preferredVoiceNames = [
    'Samantha',
    'Google US English',
    'Microsoft Zira - English (United States)',
    'Daniel',
]
const loadVoices = (): Promise<SpeechSynthesisVoice[]> => {
    const voices = speechSynthesis.getVoices()
    if (voices.length) return Promise.resolve(voices)
    return new Promise(resolve => {
        const finish = () => {
            clearTimeout(timeout)
            speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged)
            resolve(speechSynthesis.getVoices())
        }
        const onVoicesChanged = () => {
            if (speechSynthesis.getVoices().length) finish()
        }
        const timeout = setTimeout(finish, 2000)
        speechSynthesis.addEventListener('voiceschanged', onVoicesChanged)
    })
}
const selectVoice = (voices: SpeechSynthesisVoice[], lang: string) => {
    const normalizeLanguage = (value: string) => value.replaceAll('_', '-').toLowerCase()
    const matchingVoices = voices.filter(voice => normalizeLanguage(voice.lang) === normalizeLanguage(lang))
    return preferredVoiceNames
        .map(name => matchingVoices.find(voice => voice.name === name))
        .find(voice => voice !== undefined)
        ?? matchingVoices.find(voice => voice.default)
        ?? matchingVoices[0]
        ?? null
}
const getInstance = (options: Options) => {
    if(!instance){
        instance = new SpeechSynthesisUtterance()
        const { rate = 1, volume = 1, pitch = 1, lang = 'en-US' } = options
        instance.rate = rate
        instance.volume = volume
        instance.pitch = pitch
        instance.lang = lang
    }
    return instance
}
export const useAudio = (options: Options) => {
    const pronounce  = getInstance(options)
    const playAudio = async (word: string) => {
        pronounce.voice = selectVoice(await loadVoices(), pronounce.lang)
        pronounce.text = word //设置发音的单词
        speechSynthesis.speak(pronounce) // 播放发音
    }

    return {
        playAudio
    }
}

