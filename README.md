# Splendor

《璀璨宝石》经典双人规则的中文同屏网页版。两位玩家共用一台 Pad 或电脑，浏览器在本机完成规则结算，并在每步操作后保存牌局。

[在 ChatGPT Sites 打开牌桌](https://gem-atelier-for-two.bigpankk.chatgpt.site)

![Pad 横屏双人牌桌](docs/board.webp)

## 开始玩

打开站点后直接开局。点页头「全屏」进入沉浸式牌桌，「设置」可以选择并排或对坐。对坐时，玩家二的筹码区与个人操作面板会转向平板另一端。当前浏览器无法进入系统全屏时，页面会显示 iPad 从主屏幕打开的操作说明。

选筹码后点「确认拿取」，连点同一色可选择两枚。点市场牌可购买或预留，点牌堆可盲留。查看预留牌前请对方移开视线。刷新能恢复本浏览器里的牌局，旋转屏幕或切换窗口会盖回已揭开的手牌。

鼠标悬停、键盘聚焦或在 Pad 上长按市场牌或自己已揭开的预留牌，可查看当前玩家能否购买。提示会列出实际支付，或显示抵扣黄金后还差几枚、涉及哪些颜色。

## 本地运行和验证

用 Python 3 启动静态服务器，再打开终端显示的本机地址。

```sh
python3 -m http.server 8000 --directory dist --bind 127.0.0.1
```

使用 Node.js 20 或以上版本运行规则测试。

```sh
node --test engine.test.mjs
```

`dist/engine.mjs` 处理回合、支付、贵族和终局。`dist/cards.mjs` 收录 90 张发展牌与 10 张贵族。规则依据 [Asmodee 英文规则书](https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2022/01/SCSPL01EN_SPLENDOR_RULES_LIGHT.pdf)，牌面数值可参考[经典版牌表](https://github.com/seal256/splendor/blob/master/assets/cards.csv)。十二幅市场插画与六枚宝石图像为本项目制作。三位贵族的缩略图来自克利夫兰艺术博物馆开放馆藏，详见[肖像来源](docs/noble-portraits.md)。
