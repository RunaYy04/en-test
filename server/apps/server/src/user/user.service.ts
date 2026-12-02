import { Injectable } from '@nestjs/common';
import { PrismaService } from '@libs/shared';
import { ResponseService } from '@libs/shared';
import type { RefreshTokenPayload, Token, UserLogin, UserRegister, UserUpdate } from '@en/common/user';
import type { Prisma } from '@libs/shared/generated/prisma/client';
import { AuthService } from '../auth/auth.service';
import { updateUserSelect, UserSelect as userSelect } from './user.select';
import { JwtService } from '@nestjs/jwt';
import { MinioService } from '@libs/shared/minio/minio.service';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly responseService: ResponseService,
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
  ) { }

  //登录
  async login(createUserDto: UserLogin) {
    const data = {
      ...createUserDto,
    }
    //校验手机是否存在
    const user = await this.prisma.user.findUnique({
      where: {
        phone: data.phone
      }
    })
    if (!user) {
      return this.responseService.error(null, '手机号不存在')
    }
    //校验密码
    if (user.password !== data.password) {
      return this.responseService.error(null, "密码错误")
    }
    //校验成功后
    //更新最后登录时间,并返回更新后的User信息
    const updateUser = await this.prisma.user.update({
      where: {
        id: user.id
      },
      data: {
        lastLoginAt: new Date()
      },
      //不能返回密码,没有排除,只能这样 选
      select: userSelect

    })
    //生成token
    const token = this.authService.generateToken({ userId: updateUser.id, name: updateUser.name, email: updateUser.email })

    return this.responseService.success({ ...updateUser, token })
  }
  //注册
  async regist(createUserDto: UserRegister) {
    const data: Prisma.UserCreateInput = {
      ...createUserDto,
      lastLoginAt: new Date()//刚注册完,算登录
    }
    //校验手机是否存在
    const phoneUser = await this.prisma.user.findUnique({
      where: {
        phone: data.phone
      }
    })
    if (phoneUser) {
      return this.responseService.error(null, '手机号已存在')
    }
    //校验邮箱是否存在
    if (data.email) {
      const emailUser = await this.prisma.user.findUnique({
        where: {
          email: data.email
        }
      })
      if (emailUser) {
        return this.responseService.error(null, '邮箱已存在')
      }
    }
    //数据库里注册
    const newUser = await this.prisma.user.create({
      data,
      //不能返回密码,没有排除,只能这样 选
      select: userSelect
    })
    //生成token
    const token = this.authService.generateToken({ userId: newUser.id, name: newUser.name, email: newUser.email })

    return this.responseService.success({ ...newUser, token })
  }
  //刷新token
  async refreshToken(createUserDto: Omit<Token, 'accessToken'>) {
    try {
      //verify(token) 会做几件事：(最后会返回解析完的payload)
      //假设token是: header.payload.signature
      // 1. 拆开 JWT 三段
      // 2. 解码 header 和 payload
      // 3. 用 secret 重新计算签名
      // 4. 对比签名是否一致
      // 5. 检查 exp 是否过期
      // 6. 如果都通过，返回 payload
      // 7. 如果失败，抛出异常
      const decoded = this.jwtService.verify<RefreshTokenPayload>(createUserDto.refreshToken)
      
      //检验是不是refreshToken,防止用accessToken冒充
      if (decoded.tokenType === 'access') {
        return this.responseService.error(null, 'token过期或无效')
      }

      //检验payload里的userid是不是伪造的
      const user = await this.prisma.user.findUnique({
        where: {
          id: decoded.userId
        }
      })
      if (!user) {
        return this.responseService.error(null, 'token过期或无效')
      }

      //经过重重考验,返回新token
      const token = this.authService.generateToken({userId:user.id,name:user.name,email:user.email})
      return this.responseService.success(token)


    } catch (error) {
      return this.responseService.error(null, 'token过期或无效')
    }
    
  }
  //上传头像
  async uploadAvatar(file: Express.Multer.File) {
    if (!file) {
      return this.responseService.error(null, '文件不存在')
    }
    if (file.size > 1024 * 1024 * 5) {
      return this.responseService.error(null, '文件大小不能超过5MB')
    }
    //获取minio客户端
    const client = this.minioService.getClient();
    //获取bocket桶名
    const bucket = this.minioService.getBucket();
    //资源名称
    const fileName = `${Date.now()}-${file.originalname}`;
    //上传资源到minio
    await client.putObject(bucket,fileName,file.buffer,file.size,{"Content-Type": file.mimetype})
    //返回 拼接后的 文件url

    //通过ssl开启情况确定前缀
    const baseUrl = (!!Number(this.configService.get('MINIO_USE_SSL'))) ? 'https' : 'http'
    //端口
    const port = this.configService.get('MINIO_PORT')
    //数据库url
    const databaseUrl = `/${bucket}/${fileName}`
    //拼接url
    const previewUrl = `${baseUrl}://${this.configService.get('MINIO_ENDPOINT')}:${port}${databaseUrl}`

    return this.responseService.success({
      previewUrl,
      databaseUrl
    })
  
  }
  //更新用户
  async updateUser(createUserDto:UserUpdate,user:Request['user']){
    // update 和 updated,后者表示 已经被更新的用户
    const updatedUser = await this.prisma.user.update({
      where:{
        id:user.userId,
      },
      data:{
        name:createUserDto.name,
        email:createUserDto.email,
        address:createUserDto.address,
        avatar:createUserDto.avatar,
        bio:createUserDto.bio,
        isTimingTask:createUserDto.isTimingTask,
        timingTaskTime:createUserDto.timingTaskTime
      },
      select:updateUserSelect
    })

    return this.responseService.success(updatedUser)

  }
}
