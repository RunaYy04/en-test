import { serverApi, type Response } from '..';
import type { ResultLearn } from '@en/common/learn';
import type { Word } from '@en/common/word';

//读取一组的单词列表(10个)
export const getWordList = (courseId: string) => {
    return serverApi.get(`/learn/word/${courseId}`) as Promise<Response<Word[]>>
}

//保存学完的单词
export const saveWordMaster = (wordIds: string[]) => {
    return serverApi.post('/learn/word/master', { wordIds }) as Promise<Response<ResultLearn>>
}
