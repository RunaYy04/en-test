import { Injectable } from '@nestjs/common';
import { chatMode } from './prompt.mode';
import { ResponseService } from '@libs/shared';

@Injectable()
export class PromptService {
  constructor(private readonly responseService: ResponseService) {}
  findAll() {
    return this.responseService.success(
      //通过.map方法, 过滤不用给前端的提示词
      chatMode.map(item=>({
      id: item.id,
      label: item.label,
      role: item.role
    })));
  }

}
