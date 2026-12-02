import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TokenPayload, RefreshTokenPayload, Token } from '@en/common/user';

@Injectable()
export class AuthService {
    constructor(private readonly jwtService: JwtService) { }
    generateToken(payload: TokenPayload): Token {
        //sign 方法创建token,传入payload和(可选)配置
        //payload: 载荷,可以让开发者自定义信息 {userId,name,email}
        //创建两个 token
        //accessToken ,负责验证,过期时间很快,  access: 访问
        //refreshToken,负责刷新,过期时间7天,   fresh: 刷新
        //所以还需要提供刷新token的接口 
        return {
            accessToken: this.jwtService.sign<RefreshTokenPayload>({ ...payload, tokenType: 'access' }),//第一个参数一整个都算是'payload'
            refreshToken: this.jwtService.sign<RefreshTokenPayload>({ ...payload, tokenType: 'refresh' }, { expiresIn: '7d' }),
        }
    }
}
