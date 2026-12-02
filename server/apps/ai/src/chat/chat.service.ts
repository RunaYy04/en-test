import { Injectable, OnModuleInit } from '@nestjs/common';
import { createDeepseek, createCheckpoint, createTavilySearch, createDeepseekReasoner } from '../llm/llm.config';
import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';
import type { ChatDto, ChatRoleType } from '@en/common/chat'
import { AIMessageChunk, createAgent, type ReactAgent } from 'langchain'
import { chatMode } from '../prompt/prompt.mode';
import { ResponseService } from '@libs/shared';

@Injectable()
export class ChatService implements OnModuleInit {
  constructor(private readonly responseService: ResponseService) { }
  private checkpointer!: PostgresSaver;
  private searchTool!: ReturnType<typeof createTavilySearch>;

  async onModuleInit() {
    //1.初始化checkpoint
    this.checkpointer = await createCheckpoint()
    //2.初始化WebSearch工具
    this.searchTool = createTavilySearch()
  }

  streamCompletion(createChatDto: ChatDto) {
    //ChatDto有 role,userId,content
    //1.通过role获取prompt
    const promptObject = chatMode.find(item => item.role === createChatDto.role)
    if (!promptObject) {
      throw new Error('模式不存在')
    }
    //2.拿到提示词
    const prompt = promptObject.prompt
    //3.搜索是否开启
    const tools = createChatDto.webSearch ? [this.searchTool] : []
    //4.是否思考
    let model = createChatDto.deepThink ? createDeepseekReasoner() : createDeepseek()
    //5.创建agent
    const agent = createAgent({
      model: model,
      systemPrompt: prompt,
      tools,
      checkpointer: this.checkpointer
    })

    if (!agent) throw new Error('agent 不存在');
    //5.组装消息格式
    const id = createChatDto.userId + '-' + createChatDto.role//线程id
    const stream = agent.stream({
      messages: [{ role: 'human', content: createChatDto.content }]
    }, {
      configurable: { thread_id: id },//用于会话隔离 + 历史记录存储
      streamMode: 'messages'//流式返回
    })

    return stream
  }

  async findAll(userId: string, role: ChatRoleType) {
    const messages = await this.checkpointer.get({
      configurable: { thread_id: userId + '-' + role },
    })
    const list = messages?.channel_values.messages as AIMessageChunk[]
    if (!list) return this.responseService.success([])
    return this.responseService.success(list?.map(item => ({
      content: item.content,
      role: item.type,
      reasoning: item.additional_kwargs?.reasoning_content
    })))
  }

}
