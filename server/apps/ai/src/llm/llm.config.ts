import { ChatDeepSeek } from "@langchain/deepseek";
import { ConfigService } from "@nestjs/config";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres"
import { TavilySearchAPIRetriever } from "@langchain/community/retrievers/tavily_search_api"
import { DynamicTool } from "@langchain/core/tools"


//v4已自动决定是否思考,下面只是做兼容
//1.初始化deepseek-chat
export const createDeepseek = () => {
    const configService = new ConfigService();
    return new ChatDeepSeek({
        apiKey: configService.get<string>('DEEPSEEK_API_KEY'),
        model: configService.get<string>('DEEPSEEK_API_MODEL'),
        streaming: true, //流式输出

    });
}
//2.初始化deepseek-reasoner
export const createDeepseekReasoner = () => {
    const configService = new ConfigService();
    return new ChatDeepSeek({
        apiKey: configService.get<string>('DEEPSEEK_API_KEY'),
        model: configService.get<string>('DEEPSEEK_REASONER_API_MODEL'),
        streaming: true, //流式输出
    });
}

//3.初始化checkpoint
export const createCheckpoint = async () => {
    const configService = new ConfigService();
    const checkpointer = PostgresSaver.fromConnString(configService.get<string>('AI_DATABASE_URL')!)
    await checkpointer.setup()
    return checkpointer

}

//4.初始化WebSearch (Tavily)
const MAX_CONTENT_LENGTH = 500; // 每个搜索结果最多取前500字符

export const createTavilySearch = () => {
    const configService = new ConfigService();
    const retriever = new TavilySearchAPIRetriever({
        apiKey: configService.get<string>('TAVILY_API_KEY'),
        k: 5,
        searchDepth: "basic",
    });

    return new DynamicTool({
        name: "web_search",
        description: "搜索互联网获取实时信息。当你需要查找最新新闻、数据、知识时使用。输入应为搜索关键词。",
        func: async (query: string) => {
            const docs = await retriever.invoke(query);
            const results = docs.map((doc, i) => {
                const content = doc.pageContent.length > MAX_CONTENT_LENGTH
                    ? doc.pageContent.substring(0, MAX_CONTENT_LENGTH) + "..."
                    : doc.pageContent;
                return `[${i + 1}] ${doc.metadata?.title || "无标题"}\n来源: ${doc.metadata?.source || "web"}\n内容: ${content}`;
            }).join("\n\n---\n\n");
            return results || "未找到相关结果。";
        },
    });
};
