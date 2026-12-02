import { Controller, Post, Body, UploadedFile,UseInterceptors,UseGuards, Req } from '@nestjs/common';
import type { Token, UserLogin, UserRegister, UserUpdate } from '@en/common/user'
import { UserService } from './user.service';
import { FileInterceptor } from '@nestjs/platform-express'
import { AuthGuard } from '@libs/shared/auth/auth.guard';
import type { Request } from 'express';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) { }

  //登录
  @Post('login')
  login(@Body() createUserDto: UserLogin) {
    return this.userService.login(createUserDto);
  }
  //注册
  @Post('regist')
  regist(@Body() createUserDto: UserRegister) {
    return this.userService.regist(createUserDto);
  }
  //刷新token
  @Post('refresh-token')
  refreshToken(@Body() createUserDto: Omit<Token, 'accessToken'>) {
    return this.userService.refreshToken(createUserDto);
  }
  //上传头像
  @Post('upload-avatar')
  @UseInterceptors(FileInterceptor('file'))//限制前端的key必须是file
  uploadAvatar(@UploadedFile() file: Express.Multer.File) {
    return this.userService.uploadAvatar(file)
  }
  //更新用户
  @UseGuards(AuthGuard)
  @Post('update-user')
  updateUser(@Body()createUserDto: UserUpdate,@Req() req:Request) {
    const user = req.user
    return this.userService.updateUser(createUserDto,user);
  }
}
