import { serverApi, type Response } from "..";
import type { WordQuery, WordList } from "@en/common/word"

export const getWordBookList = (params: WordQuery, retriesLeft = 0):Promise<Response<WordList>> => {
    const config = { params, retriesLeft }
    return serverApi.get('/word-book', config) as Promise<Response<WordList>>
}