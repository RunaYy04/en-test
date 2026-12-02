import { Injectable } from '@nestjs/common';
import { WordQuery, } from '@en/common/word';
import { ResponseService, PrismaService } from '@libs/shared'
import { Prisma } from '@libs/shared/generated/prisma/client';

@Injectable()
export class WordBookService {
  constructor(private readonly responseService: ResponseService, private readonly prismaService: PrismaService) { }

  //GET请求返回值全是字符串, 但 参数类型 却有 bool ,是因为WordQuery定义了其是bool,所以要加,但interface仅在编译阶段存在, 运行时并不存在, 实际就是string,所以要转换
  private toBoolean(value: string | boolean): boolean | undefined {//用undifined不用false: 因为false也是查询条件,浪费性能
    return value === 'true' ? true : undefined
  }

  async findAll(query: WordQuery) {
    const { page = 1, pageSize = 12, word, ...rest } = query;

    const tags = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, this.toBoolean(value)]))
    const where: Prisma.WordBookWhereInput = {
      word: word ? { contains: word } : undefined,
      ...tags
    }
    //Promise.all: 1.串行变并发,效率提高, 2,事务
    const [total, list] = await Promise.all([//数组,靠下面的逗号划分
      this.prismaService.wordBook.count({ where }),// ,
      this.prismaService.wordBook.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),//skip: 跳过多少条记录
        take: Number(pageSize),//限制显示多少条记录
        orderBy: {
          //frq是数据库里的单词出现频率
          frq: 'desc'//desc 从大到小,asc从小到大
        }
      })
    ])
    return this.responseService.success({ total, list })
  }

}
