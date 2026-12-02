//select属性,规定 Prisma操作 的返回能有哪些,本质排除密码
export const UserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  address: true,
  avatar: true,
  wordNumber: true,
  dayNumber: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
  bio: true,
  isTimingTask: true,
  timingTaskTime: true,
}

export const updateUserSelect = {
  name: true,
  email: true,
  address: true,
  avatar: true,
  bio: true,
  isTimingTask: true,
  timingTaskTime: true,
}