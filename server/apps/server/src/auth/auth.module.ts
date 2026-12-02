import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SharedModule } from '@libs/shared';

@Module({
    imports:[SharedModule],//要用JwtService
    providers:[AuthService],
    exports:[AuthService]
})
export class AuthModule {}
