import type { TrackerConfig } from '@en/common/tracker';
import { getFingerprint } from '@/uv';
import { reportEvent } from '@/event';
import { reportError } from '@/error';
import { reportPv } from '@/pv';
import { reportPerformance } from '@/performance';
import { reportFetch } from '@/report';
export class Tracker {
    private config: TrackerConfig
    private initPromise: Promise<string> | null = null

    constructor(config: TrackerConfig) {
        this.config = config
        reportPv(() => this.init(), config)
    }

    protected init(): Promise<string> {
        if (this.initPromise) return this.initPromise

        const config = this.config
        this.initPromise = getFingerprint(config)
            .catch((error) => {
                this.initPromise = null // 下次路由跳转或绑定用户时重试
                throw error
            })
            .then((visitorId) => {
                reportEvent(visitorId, config)
                reportError(visitorId, config)
                reportPerformance(visitorId, config)
                return visitorId
            })

        return this.initPromise
    }

    public async setUserId(userId: string) {
        const visitorId = await this.init()
        const url = this.config.baseUrl + this.config.uv.updateApi
        await reportFetch(url, { visitorId, userId })
    }
}
