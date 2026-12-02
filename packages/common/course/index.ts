//单个课程
export interface Course {
    id: string; // 课程ID
    name: string; // 课程名
    value: string; // 课程value
    description: string; // 课程描述
    teacher: string; // 教师
    url: string; // 课程url
    price: string; // 课程价格
}

export type CourseList = Course[]