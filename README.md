# 五子棋网页游戏

一个纯前端五子棋游戏，支持 15x15 棋盘、本地双人对弈、胜负判定、悔棋、重开和落子记录。

## 本地运行

直接打开 `index.html`，或者启动一个静态服务：

```bash
python3 -m http.server 8787
```

然后访问：

```text
http://127.0.0.1:8787/index.html
```

## Docker 部署

构建并启动容器：

```bash
docker compose up --build -d
```

访问：

```text
http://127.0.0.1:8080
```

停止服务：

```bash
docker compose down
```
