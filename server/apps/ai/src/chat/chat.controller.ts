import { Controller, Get, Post, Body, Res, Query } from '@nestjs/common';
import { ChatService } from './chat.service';
import type { ChatDto, ChatRoleType } from '@en/common/chat';
import type { Response } from 'express';


@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) { }

  @Post()
  async create(@Body() createChatDto: ChatDto, @Res() res: Response) {
    //设置返回格式 SSE ,流式输出
    res.setHeader('Content-Type', 'text/event-stream');//SSE流式输出
    res.setHeader('Cache-Control', 'no-cache');//不缓存
    res.setHeader('Connection', 'keep-alive');//保持连接
    const stream = await this.chatService.streamCompletion(createChatDto);
    for await (const chunk of stream) {
      const [msg] = chunk
      //拿到深度思考的内容
      const thinkMsg = msg.additional_kwargs?.reasoning_content ?? ''
      if (thinkMsg) {
        res.write(`data: ${JSON.stringify({
          content: thinkMsg,
          role: 'ai',
          type:'reasoning'
        })}\n\n`);//SSE格式发送数据
      }
      const content = msg.content ?? ''


      res.write(`data: ${JSON.stringify({
        content: msg.content,
        role: 'ai',
        type:'chat'
      })}\n\n`);//SSE格式发送数据
    }
    res.end();
  }

  @Get('history')
  findAll(@Query('userId') userId: string, @Query('role') role: ChatRoleType) {
    return this.chatService.findAll(userId, role);
  }

}
