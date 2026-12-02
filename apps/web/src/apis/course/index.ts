import { serverApi, type Response } from "..";
import type { CourseList } from '@en/common/course'

export const getCourseList = () => {
    return serverApi.get('/course/list') as Promise<Response<CourseList>>
}

//我的课程
export const getMyCourse = () => {
    return serverApi.get('/course/my') as Promise<Response<CourseList>>
}
