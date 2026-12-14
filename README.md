<h1 align="center"><img src="public/nexus.svg" width="34" alt=""> Nexus</h1>

<p align="center">
  <strong>The Agent-Native Commerce Platform</strong><br>
  Humans define goals. Agents negotiate outcomes.
</p>

<p align="center">
  <a href="https://maxenergy666.github.io/Nexus/"><strong>在线体验</strong></a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#一次采购的三个视角">产品截图</a> ·
  <a href="#设计取舍">设计取舍</a> ·
  <a href="#部署">部署</a> ·
  <a href="https://github.com/MaxEnergy666">@MaxEnergy666</a>
</p>

**如果买家和商家各有一个替自己谈判的智能体，一笔交易会怎样达成？**

Nexus 把一次笔记本电脑采购的起点从商品列表换成了买家的需求。买家说清预算、交期和偏好，三家商户分别报价。你可以站在双方的角度追踪每次还价，调整商家的利润要求，最后在企业账本中核对成交结果。

![买方智能体向三家商户同时发出询价，NovaTech 单独连接自己的财务智能体](docs/images/agent-network.png)

> **Simulation** · 这是一套在浏览器内运行的交易模拟。商品、经营数据和通信记录均为模拟数据。智能体按本地规则作出决定，订单只保存在本机，无需账户、模型密钥或支付服务。

## 快速开始

准备 Node.js 22.12+ 和 npm。项目已在 Node.js 24 上验证。在包含 `package.json` 的目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的地址，默认是 `http://127.0.0.1:5173/`。保留运行窗口。想随时双击打开，可以直接生成[离线文件](#离线单文件)。

首次打开时，界面会根据浏览器语言显示中文或英文。点击右上角的 **中文 / EN** 滑动开关即可切换，刷新后会记住你的选择。切换时，议价和补货照常进行，自己填写的需求保留原文。

首次体验可以保留默认需求。以下步骤使用英文按钮名。

1. **Customer Space** → **Publish Demand**。等待三家商户返回报价，切换偏好查看排名变化。
2. **Agent Network** → **Start negotiation**。选择 **Finance Agent**，展开 **Decision history**，查看商家拒绝还价的依据。
3. **Business Space** → **Run autonomous operations**。等补货建议出现，选择 **Approve plan** 或 **Reject plan**。
4. 回到 **Customer Space** → **Accept Deal** → **Confirm order**。点击 **View business ledger**，向下滚动到 **Order ledger** 核对订单。

## 一次采购的三个视角

### 买方如何在三份报价中做选择

> 我想买一台适合本地 AI 开发的轻薄笔记本，预算不超过 8000 元，要求 3 天内送达，优先考虑性能和售后保障。

ReverseMarket 把一句话里的预算、期限和偏好提取为可编辑的条件。买方智能体（CAI）将同一份询价发给三家商户。商户看到同一个需求编号，买家可以直接比较它们的承诺。

![ReverseMarket 购买意图、可编辑条件、工作进度与三家候选商户](docs/images/customer-space.png)

**最低价为什么排第三？** Atlas 报价 ¥7,499，正好需要 72 小时送达。NovaTech 贵 ¥300，但能提前一天到货，性能和信任评分也更高。按默认偏好，NovaTech 以 82.6 分排第一，Vertex 以 82.1 分紧随其后。

![性能与信任优先时，NovaTech、Vertex、Atlas 依次排列](docs/images/quality-first.png)

<details>
<summary><strong>对照实验</strong> · 只改价格偏好或到货时间，谁会排第一？</summary>

把 **Preference strategy** 改成 **Price first**，保留原预算和交期。Atlas 的价格优势使它升到第一。

![价格优先时，Atlas 以 7499 元排在第一位](docs/images/price-first.png)

恢复 **Quality & trust first**，再把 **Delivery deadline** 改为 24 小时并移出输入框。只有 Vertex 能按时交货，另两家的直接选择按钮会停用。

![要求 24 小时内到货时，只有 Vertex 可以直接选择](docs/images/deadline.png)

</details>

### 买卖双方如何谈到 ¥7,604

Agent Network 展示买方与各家商户智能体（BAI）的直接通信。NovaTech 收到还价后，会向自己的财务智能体申请审核。选中任意节点，可以查看它的目标、约束和近期决定。

![NovaTech 向 Finance Agent 发送利润审核请求，右侧显示成本约束与售价底线](docs/images/negotiation.png)

| 谁在做决定 | 计算依据 | 结果 |
| --- | --- | ---: |
| 买方首次还价 | 标价 ¥7,799 × 94%，取整到元 | ¥7,331 |
| 财务核对底价 | 成本 ¥6,800 ÷（1 − 8%），向上取整 | ¥7,392 |
| 商家提出反报价 | 标价 ¥7,799 × 97.5%，本轮满足利润底线 | ¥7,604 |
| 消费者衡量差价 | 比 NovaTech 标价少 ¥195，比 Atlas 初始报价多 ¥105 | 48 小时到货 |

多付 ¥105 能提前一天到货，同时获得更高的性能和商家信任评分。这个差价是否值得，由消费者决定。可以接受、拒绝，或者再谈一轮。

![买方复核后展示 7604 元方案，保留接受、继续议价和拒绝三个选项](docs/images/buyer-decision.png)

<details>
<summary><strong>查看交易证据</strong> · 报价详情、财务决定、消息原文和第三轮结果</summary>

| 买方看到的商品与权重 | 商家财务看到的审核依据 |
| :---: | :---: |
| ![NovaBook Pro 14 价格、性能、库存和评分权重](docs/images/quote-details.png) | ![财务审核记录显示 8% 毛利底线和 7392 元最低售价](docs/images/finance-review.png) |

消息流将最新记录放在上方。由下往上读，可以依次看到审核请求、底价、拒绝原因、反报价和买方建议。

![消息流中的利润审核、拒绝、反报价和推荐记录](docs/images/message-stream.png)

另一条可复现的路径是连续两次点击 **Continue Negotiation**。默认条件下，第二轮报 ¥7,487，第三轮报 ¥7,392，刚好触及财务底价。下文的订单采用首轮 ¥7,604 的方案。

![第三轮报价触及底价，继续议价按钮变为 Final terms](docs/images/final-round.png)

</details>

### 企业如何决定接单和补货

OnePerson Corp 以 NovaTech Studio 为例。经营者能同时看到当月数据、售价底线以及来自消费者的询价 `RFQ-0001`。在消费者确认之前，报价不会计入营收。

![NovaTech 企业页同时展示月营收、库存、售价底线和同一份询价](docs/images/business-space.png)

**如果商家临时提高毛利要求，之前谈好的价格还有效吗？** 把最低毛利率从 8% 调到 40%，成本仍是 ¥6,800，最低售价会升至 ¥11,334。买家的预算只有 ¥8,000，原方案随即失效。将要求调回 8%，双方可重新评估。

| 允许成交 · 8% | 超出预算 · 40% |
| :---: | :---: |
| ![8% 毛利要求下底价为 7392 元](docs/images/floor-default.png) | ![40% 毛利要求下底价为 11334 元](docs/images/floor-raised.png) |

![消费者端显示超出预算 3334 元，原方案无法确认](docs/images/deal-declined.png)

**补货由谁拍板？** 库存团队盘点出 8 台现货，销售预计下期售出 10 台，另需保留 2 台。缺口是 4 台。财务核对可用资金，CEO 提出采购 ¥27,200 的方案，等待创始人批准。

![库存、销售与财务依次给出依据，CEO 提交四台笔记本的采购方案](docs/images/restock-plan.png)

<details>
<summary><strong>查看公司内部协作</strong> · 六个岗位与采购执行结果</summary>

点击岗位可以查看当前任务和最近成果。财务岗位既审核销售报价，也会限制补货支出。

![CEO 及营销、销售、财务、库存、客户成功五个岗位](docs/images/agent-team.png)

批准后库存升至 12 台，采购支出为 ¥27,200。拒绝时支出和库存保持原值。库存充足时再次运行，系统会跳过采购。

![补货执行完成后库存为 12 台，可用资金为 20800 元](docs/images/restock-result.png)

</details>

### 成交以后，如何核对这笔账

批准补货，再由消费者确认首轮报价。企业端会记录 `NX-0001`，并保留它与询价 `RFQ-0001` 的对应关系。

![企业月营收 192244 元、订单 25 笔、现货 11 台](docs/images/sales-metrics.png)

![订单账本列出 7604 元收入、804 元毛利和 48 小时交期](docs/images/order-ledger.png)

| 经营指标 | 初始 | 批准补货后 | 确认订单后 |
| --- | ---: | ---: | ---: |
| 现货 | 8 台 | 12 台 | 11 台 |
| 当月订单 | 24 笔 | 24 笔 | 25 笔 |
| 当月营收 | ¥184,640 | ¥184,640 | ¥192,244 |
| 当月毛利 | ¥21,440 | ¥21,440 | ¥22,244 |
| 当月毛利率 | 11.61% | 11.61% | 11.57% |

**多赚了 ¥804，为什么月毛利率反而下降？** 这笔订单的毛利率约为 10.57%，低于原来的月平均值。它增加了毛利总额，也略微拉低了整体毛利率。补货则改变库存和采购支出，销售发生时才按售出的台数扣减商品成本。

<details>
<summary><strong>核对成交顺序</strong> · 消费者确认、订单回执与通信记录</summary>

<p align="center">
  <img src="docs/images/confirm-order.png" width="465" alt="最终确认窗口列出商品、商户、交期及模拟交易说明">
</p>

![消费者收到 NX-0001 订单回执](docs/images/buyer-receipt.png)

![消息中先记录消费者接受报价，再创建订单](docs/images/events.png)

</details>

### 移动端

| 购买需求 | 协商网络 | 企业经营 |
| :---: | :---: | :---: |
| ![手机上的需求输入与发布](docs/images/mobile-customer.png) | ![手机上的五个通信节点](docs/images/mobile-network.png) | ![手机上的经营指标和营收走势](docs/images/mobile-business.png) |

## 设计取舍

### 谁来定义一笔好交易

预算、交期和现货决定一笔订单能否成交。价格、性能、配送速度和商家信任决定买家优先考虑谁。**超预算的初始报价仍可议价**，因为降价有机会让方案变得可行。交期则是另一回事，商家即使愿意降价，48 小时的配送也无法满足明天就要用电脑的买家。

当前用商家信任评分近似表达售后保障。这个简化让权重可以直接比较，也留下了一个问题。对于每天依赖电脑工作的用户，维修响应时间和备用机承诺可能比一个综合分数更有用。

| 偏好 | 价格 | 性能 | 配送 | 信任 |
| --- | ---: | ---: | ---: | ---: |
| 价格优先 | 65% | 15% | 10% | 10% |
| 均衡 | 30% | 25% | 20% | 25% |
| 性能与信任优先 | 10% | 35% | 15% | 40% |

价格分由本轮报价中的相对价格和预算余量组成，两者占比为 9∶1。配送分以 96 小时为参考。超预算或延迟会扣分，满足全部条件的报价优先排列。由于价格分随同组报价变化，匹配分适合比较同一轮候选方案。[查看评分和议价规则](src/domain/market.ts)

### 哪些决定可以委托

买方可以委托询价、比较和还价，消费者保留最终下单权。企业可以委托库存检查和资金测算，创始人保留采购批准权。确认订单时再次检查报价、库存和成交条件，同一份询价最多生成一笔订单。外部商家的成交只扣对应商家的库存。[查看交易规则](src/domain/runtime.ts) · [查看经营规则](src/domain/business.ts)

### 如何复现一次决定

三个工作空间读取同一份交易记录。网络页可以暂停和继续，刷新后从浏览器保存的进度恢复。当前版本聚焦三款笔记本，用明确规则提取中英文需求、计算报价和推进协商。网络页的默认议价对象是可调价的 NovaTech，消费者也可以在其他商户的报价卡上单独发起议价。

这套设计便于复算每一次让价。真实跨商户交易还需要处理身份验证、库存预留和履约争议。当前版本让本机用户同时观察买卖双方，在真实市场里，商家的成本和底价应只对商家可见。

## 部署

下面三种方式共用同一份源码。首次下载后先运行一次 `npm ci`。浏览器按访问地址保存进度，离线文件、本地网址和公开站点各自独立。

### 离线单文件

```sh
npm run demo
```

在项目根目录找到生成的 `Nexus.html`，用 Chrome 或 Edge 直接打开。样式、字体、图标和三个工作空间均包含在文件中。修改源码后重新生成即可。

### GitHub Pages

项目站点通常位于仓库名对应的子路径下。使用上一步的单文件可以让浏览器在这个子路径下直接加载全部资源。

1. 运行 `npm run demo`，把生成的文件复制为 `docs/index.html`。下面的命令可在 Windows、macOS 和 Linux 上使用。

   ```sh
   node -e "require('node:fs').copyFileSync('Nexus.html', 'docs/index.html')"
   ```

2. 将 `docs/index.html` 随项目提交到准备发布的分支，例如 `main`。每次更新站点时，重新生成并复制文件，再提交更新。
3. 在仓库的 **Settings → Pages → Build and deployment** 中，将 **Source** 设为 **Deploy from a branch**，选择对应分支和 **/docs**，点击 **Save**。
4. 发布完成后，在 **Settings → Pages** 点击 **Visit site**。切换到 **Agent Network** 后刷新，确认网络图可以重新打开。[GitHub Pages 发布来源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 静态网站根目录

```sh
npm run build
npm run preview -- --port 4173 --strictPort
```

本地预览地址为 `http://127.0.0.1:4173/`，预览进程运行期间可访问。部署时，把 `dist/` 内的全部文件放到站点根目录，保留 `assets/` 子目录。三个页面使用 `#customer`、`#network` 和 `#business` 切换。

## 工程与验证

界面使用 React、TypeScript、Tailwind CSS 4 和 Lucide。React Flow 绘制通信网络，Recharts 绘制营收趋势，Vite 负责构建。

| 想了解的内容 | 代码入口 |
| --- | --- |
| 初始商品、成本和消费者需求 | [data.ts](src/domain/data.ts) |
| 需求中的金额、时间与偏好如何提取 | [intent.ts](src/features/customer/intent.ts) |
| 报价、协商和补货如何跨页面推进 | [Simulation.tsx](src/store/Simulation.tsx) |
| 如何生成可独立打开的网页 | [build-demo.mjs](scripts/build-demo.mjs) |
| 排名、底价、重复确认、库存与审批的边界情况 | [commerce.test.ts](tests/commerce.test.ts) |

运行 `npm test` 检查业务规则，运行 `npm run check` 检查类型。更多背景见[产品说明](docs/PRODUCT_SPEC.md)和[实施计划](docs/IMPLEMENTATION_PLAN.md)。
