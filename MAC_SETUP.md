# Mac 开发环境

项目已从 `RunaYy04/english` 的 `main` 分支克隆到：

```text
/Users/yy04/Desktop/WS-Me/English
```

本次按“旧测试数据不用保留”重新初始化数据库和对象存储。Windows 原来的账号、词库、聊天记录和上传文件没有导入。

## 日常启动

在项目根目录执行：

```bash
pnpm run mac:start
```

这个命令会在后台启动项目自己的 PostgreSQL、MinIO、Vue 前端、NestJS 主后端和 AI 服务，等页面和接口就绪后返回。已经运行时可以再次执行。

| 服务 | 地址 |
| --- | --- |
| 前端 | http://localhost:8080/ |
| 主后端 | http://localhost:3000/api/v1/ |
| AI 服务 | http://localhost:3001/ai/v1/ |
| MinIO 文件接口 | http://127.0.0.1:9000/ |
| MinIO 控制台 | http://127.0.0.1:9001/ |
| PostgreSQL | 127.0.0.1:5432，数据库 `english` 和 `langchain` |

停止本项目的开发服务：

```bash
pnpm run mac:stop
```

停止或重启服务会保留本地数据。电脑重启后，再执行 `pnpm run mac:start`。

查看后台开发日志：

```bash
tail -f .local/dev.log
```

也可以在前台开发，直接观察各服务的输出：

```bash
pnpm run mac:services
pnpm run all
```

前台运行时，`Ctrl+C` 停止前端和两个 NestJS 应用；随后执行 `pnpm run mac:stop` 停止 PostgreSQL 和 MinIO。后台模式已经运行时，需要先执行 `pnpm run mac:stop` 再切换到前台模式。

## 环境和首次初始化

本次使用 Node.js `24.21.0`、pnpm `10.26.1`、Homebrew PostgreSQL `18` 和 MinIO。课程要求的 Node.js 是 `24.11.1`，目前仍使用同一个 Node.js 24 大版本。根目录 `packageManager` 已固定 pnpm 版本，安装依赖沿用仓库现有锁文件。

当前 Mac 已完成以下步骤。换另一台 Mac 时，可以依次执行：

```bash
brew install postgresql@18 minio
pnpm install --frozen-lockfile
pnpm -r rebuild
pnpm run db:generate
pnpm run mac:services
pnpm run db:migrate
pnpm run db:seed
pnpm run mac:start
```

执行前需要准备 Node.js 24、pnpm/Corepack 和 `server/.env`。本地服务脚本沿用 `.env` 中的数据库及 MinIO 凭据，不会打印这些凭据，也不会修改 Windows 的配置。

`db:seed` 使用课程原有脚本创建 8 门示例课程、上传 8 张课程图片，只需在空数据库首次初始化时执行一次。该脚本重复执行会增加重复课程。

## 导入词库

课程词库文件位于：

```text
/Users/yy04/Downloads/数据库/数据库脚本/ecdict.csv
```

数据库服务启动后，在项目根目录执行：

```bash
pnpm run db:import-words "/Users/yy04/Downloads/数据库/数据库脚本/ecdict.csv"
```

导入器按 GB18030 严格解码，用标准 CSV 解析器保留字段中的逗号、引号和换行，并沿用课程脚本的字段及考试标签映射。数据源中的 `detail` 和 `audio` 不属于当前 `WordBook` 模型，不写入数据库。

数据按每批 1,000 条写入同一个事务，全部成功后才提交；解析或写入出错会回滚。命令仅接受本地数据库连接，且只向空的 `WordBook` 表导入；表中已有词条时会跳过，避免重复导入。导入不需要复制 CSV 到 Git 仓库。

原 CSV 中部分音标已有 `?`，这些字符按原样保留，正确解码无法还原丢失的音标。

2026-10-14 已导入全部 770,611 条词条。数据库总数、唯一词条数和八类考试标签数量均与原 CSV 一致；抽样字段逐项核对一致，未产生中文解码替代字符。页面的 `apple` 搜索和高考筛选已验证，重复执行导入会跳过现有词库。

## 数据和配置

| 路径 | 内容 |
| --- | --- |
| `server/.env` | 数据库、MinIO、DeepSeek、Tavily 等配置 |
| `.local/postgres/` | 本项目 PostgreSQL 数据目录 |
| `.local/minio/` | 本项目 MinIO 文件数据 |
| `.local/dev.log` | 前端和 NestJS 开发日志 |
| `.local/postgres.log` | PostgreSQL 日志 |
| `.local/minio.log` | MinIO 日志 |

`.local/` 已加入 `.gitignore`。本项目使用独立数据目录，没有启用 Homebrew 的全局 PostgreSQL 或 MinIO 开机服务。数据库和 MinIO 绑定本机回环地址。

修改 `server/.env` 后执行：

```bash
pnpm run mac:stop
pnpm run mac:start
```

## 当前验证结果

- 前端类型检查和生产构建通过。
- 主后端与 AI 应用编译通过。
- 首页、3D 模型动画和课程页面可以加载，8 张课程图片读取正常。
- 新账号注册、浏览器登录、词库查询和聊天记录接口正常。
- 两个 Prisma 数据库迁移已执行，`english` 中有 8 门示例课程。
- 单词表已有 770,611 条词条，中文释义、词库搜索和考试标签筛选已验证。
- DeepSeek 的真实回复暂不可用：2026-10-14 测试返回 `401`，提示现有 API Key 无效。用户选择稍后配置。更新 `DEEPSEEK_API_KEY` 并重启服务后再验证。

新数据库没有 Windows 的旧账号，请在页面注册自己的新账号。迁移验证使用的临时账号和上传文件已清理。

## Git 同步

本机已经通过已有的 SSH 密钥成功访问私有仓库。由于当前网络无法使用 GitHub SSH 的 22 端口，本仓库的本地 Git 配置使用 `ssh.github.com:443`：

```bash
git config --local core.sshCommand 'ssh -p 443 -o HostName=ssh.github.com -o HostKeyAlias=github.com -o BatchMode=yes -o ConnectTimeout=15 -o StrictHostKeyChecking=yes'
```

这个设置只影响当前 Mac 的这个仓库。日后仍使用常规的 `git pull`、`git add`、`git commit` 和 `git push` 命令。
