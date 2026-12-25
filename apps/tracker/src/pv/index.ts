import type { PvDto, TrackerConfig } from '@en/common/tracker';
import { report } from '@/report';

export const reportPv = (getVisitorId: () => Promise<string>, config: TrackerConfig) => {
    let lastView: Pick<PvDto, 'url' | 'path'> | undefined

    const reportView = async () => {
        const { href, protocol, host, hash, pathname } = window.location
        const view = {
            url: protocol + '//' + host,
            path: href.includes('#') ? '/' + hash : pathname,
        }
        if (lastView?.url === view.url && lastView.path === view.path) return
        lastView = view // 等待访客 ID 期间也可能触发重复的路由事件

        try {
            const body: PvDto = {
                ...view,
                referrer: document.referrer,
                visitorId: await getVisitorId(),
            }
            const queued = await report(config.baseUrl + config.pv.api, body)
            if (!queued) throw new Error('sendBeacon 未能加入发送队列')
        } catch (error) {
            if (lastView === view) lastView = undefined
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
