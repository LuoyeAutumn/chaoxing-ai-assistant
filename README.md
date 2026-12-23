<p align="center">
  <img src="assets/readme-banner-pencil.png" alt="黑白铅笔画：笑脸火柴人、学习通标志与打叉的水课，点缀小草和云朵" width="100%" />
</p>

> 感谢各位的真实使用与测评，推动工具不断优化！如果遇到题目未适配或其他 Bug，请及时[联系作者](https://github.com/LuoyeAutumn)或提交 [Issue](https://github.com/LuoyeAutumn/xuexitong-studyark/issues)。
>
> ⚠️本工具将继续长期维护。⚠️本工具不提供考试答题功能，仅提供作业答题。

# <img src="assets/logo-runtime.png" alt="" width="40" height="40" /> 学舟助手

学舟助手（StudyArk）是一款免费的学习通网页辅助脚本，配合篡改猴（Tampermonkey）使用。

## 主要功能

- **AI 答题**：章节测验与作业识别、逐题图文分析、答案与解析，核对后原生预填与提交。
- **听力题与网络检索**：读取题目音频并按需配置语音识别；可选用外部搜索补充资料。
- **自动刷课**：视频、PPT、阅读资料与章节测验自动处理，提供倍速、视频间隔、连续播放、跳过已学和超时策略。
- **待刷列表**：滚轮查看当前及后续章节，集中开始、停止、跳过与暂停；显示章节目录和视频进度。
- **课程队列**：在个人空间勾选课程，按列表顺序逐门学习；从具体课程开始时只处理本课程。
- **课程首页启动**：同步章节目录、搜索及定位未完成任务，通过原生入口进入学习页。
- **模型与设置**：内置 Ordivero 万流归序与自定义 OpenAI 兼容接口，可配置思考强度、流式输出、分析并发、学习休息和视频间隔。
- **其他功能与账号**：按需隐藏平台 AI 助教、视频水印、已结课课程、课程菜单与侧栏头像；独立账号页展示账号信息。
- **学舟浏览器**：配套桌面端（独立项目）提供多标签页、后台不节流并直接注入学舟助手脚本，见 [xuexitong-studyark-browser](https://github.com/LuoyeAutumn/xuexitong-studyark-browser)。

脚本所需代码、字体映射和图标均已内置；模型、搜索与语音识别调用仍使用你配置的接口和 API Key。

## 程序预览

| 课程选择 | 待刷列表 |
| :---: | :---: |
| <img src="assets/screenshots/course-selection.png" alt="课程选择与任务进度" width="400" /> | <img src="assets/screenshots/study-queue.png" alt="待刷滚轮与当前章节" width="400" /> |
| AI 分析答案与解析 | 章节测验原生预填 |
| <img src="assets/screenshots/ai-generated-answer-v1.04.png" alt="AI 分析后的题目答案与解析" width="400" /> | <img src="assets/screenshots/quiz-prefill.png" alt="章节测验答案预填效果" width="400" /> |

## 安装与使用

首次安装可查看 **[图文安装教程](docs/学习通脚本安装教程.md)**，包含篡改猴安装、允许用户脚本及助手安装步骤。

<a href="https://github.com/LuoyeAutumn/xuexitong-studyark/raw/HEAD/%E5%AD%A6%E4%B9%A0%E9%80%9AAI%E5%8A%A9%E6%89%8B.user.js"><img src="assets/install-button.svg" alt="点击一键安装或更新学舟助手" width="180" /></a>

1. 安装并启用 [篡改猴（Tampermonkey）](https://www.tampermonkey.net/)，点击上方链接确认安装或更新，然后刷新学习通页面。
2. 打开「学舟助手」，在「设置 → 模型设置」选择 Ordivero 万流归序或自定义接口并填写 API Key；图片题请选择支持图片的模型。
3. 章节测验或作业依次使用「提取题目」和「AI 分析」，核对结果后「预填答案」并保存或提交。
4. 课程页面在「刷课设置」调整选项，再到「待刷列表」开始；多门课程从个人空间课程列表勾选后开始。

题目列表支持题号定位、未完成筛选、单题复制和原图查看。

未弹出安装页时，可打开 [完整脚本](学习通AI助手.user.js)，复制到篡改猴编辑器并保存。

### 没有显示脚本窗口？

如果安装后没有显示「学舟助手」窗口，请按下图进入篡改猴扩展管理页，开启「允许运行用户脚本」，然后刷新学习通页面。

| ① 进入篡改猴管理页 | ② 开启「允许运行用户脚本」 |
| :---: | :---: |
| 浏览器扩展按钮 → 篡改猴右侧 ⋮ → 管理扩展程序 | 开启下图标出的开关，然后刷新学习通页面 |
| <img src="assets/screenshots/tampermonkey-manage-extension.png" alt="从浏览器扩展菜单进入篡改猴管理扩展程序" width="420" /> | <img src="assets/screenshots/tampermonkey-allow-user-scripts.png" alt="在篡改猴扩展管理页开启允许运行用户脚本" width="420" /> |

## 使用说明

- AI 答案请自行核对；人脸识别、验证码及未适配的任务需人工处理。
- 完成状态以平台为准，跳过或超时的任务仍需完成。自动答题与自动提交可能影响成绩，请在「刷课设置」中按需开启。
- 模型分析、外部搜索和语音识别会将题干、选项、图片或音频发送到对应第三方服务，请确认传输范围。
- API Key 与学习开关保存在篡改猴存储中；更新脚本后请刷新课程页面。
- 无人刷课与自动提交可能影响学习记录或成绩，请遵守课程要求。详见 [使用风险说明](docs/脚本使用风险分析报告.md)。

## 版本更新

更新说明与完整脚本下载见 **[GitHub 发行版](https://github.com/LuoyeAutumn/xuexitong-studyark/releases)**。

## 开源协议

本项目采用 [MIT 协议](LICENSE)，允许使用、修改、分发和商业使用，需保留版权与许可声明。

脚本免费提供。API Key 需自行准备，调用费用由模型、搜索或语音识别服务商收取。

本项目为第三方工具，与超星、学习通及各模型服务商官方无隶属关系。本项目基于 zhu-hailin 的开源项目二次开发，字体解密基于 wyn665817 的「超星字体解密」脚本。

## 参与贡献

不同学校的学习通系统、页面和题型可能有所不同。如果你所在学校需要适配，欢迎贡献代码；也欢迎大家完善文档、反馈问题，一起完成更多学校的适配。

- **贡献代码或文档**：Fork 本仓库，修改后提交 [Pull Request](https://github.com/LuoyeAutumn/xuexitong-studyark/pulls)，说明适用场景、修改内容和验证情况。
- **反馈问题或建议**：提交 [Issue](https://github.com/LuoyeAutumn/xuexitong-studyark/issues)，附上脚本版本、页面类型、复现步骤及必要截图，截图请遮挡个人信息与 API Key。

提交前请阅读 [协作规则](AGENTS.md)，修改时保留已有功能和使用流程。

## 支持作者

如果您觉得这个工具不错，可以请作者喝杯咖啡！☕
