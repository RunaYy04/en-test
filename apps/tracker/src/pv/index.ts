import type { PvDto, TrackerConfig } from '@en/common/tracker';
import { report } from '@/report';

export const reportPv = (getVisitorId: () => Promise<string>, config: TrackerConfig) => {
    let lastPath: string | undefined

    const reportView = async () => {
        const { href, protocol, host, hash, pathname } = window.location
        const path = href.includes('#') ? '/' + hash : pathname
        if (lastPath === path) return
        lastPath = path

        try {
            const body: PvDto = {
                url: protocol + '//' + host,
                referrer: document.referrer,
                path,
                visitorId: await getVisitorId(),
            }
            await report(config.baseUrl + config.pv.api, body)
        } catch (error) {
            console.warn('[Tracker] PV 上报失败', error)
        }
    }

    reportView() //初始化上报
    //路由的模式 hash history
    window.addEventListener('hashchange', (e) => {
        reportView()
    })
   //popstate 前进和后退
   //router.push router.replace
    window.addEventListener('popstate', (e) => {
        reportView()
    })
    const originalPushState = history.pushState //获取原始的pushState方法
    history.pushState = function (...args) {
        originalPushState.apply(this, args)
        reportView()
    }
    const originalReplaceState = history.replaceState //获取原始的replaceState方法
    history.replaceState = function (...args) {
        originalReplaceState.apply(this, args)
        reportView()
    }
}
