# GitHub 提交与线上同步

## 当前网址与部署分支

- 线上网页：https://ztttttttian.github.io/yugan-mahjong-web/#/home
- 仓库：https://github.com/ztttttttian/yugan-mahjong-web
- 自动部署分支：feature/frontend-experience。
- 工作流：.github/workflows/deploy-pages.yml。
- 版本核对：https://ztttttttian.github.io/yugan-mahjong-web/deployment.json。

GitHub Pages 继续提供单机对局、规则教学、算法实验、本机棋谱导入及复盘。账号与四人联机已接入 Render 完整服务：https://yugan-mahjong-web.onrender.com 。仓库 Actions 变量 ONLINE_APP_URL 已指向这个地址，Pages 的登录和联机入口会跳转到相应页面。

当前 Render 使用 Free 实例，MAHJONG_DATA_DIR=/tmp/mahjong-data；没有付费磁盘。账号、房间和棋谱为临时数据，服务重启、休眠或重新部署后可能丢失。修改部署分支可能触发 Render 自动重新部署，测试账号可能需要重新注册。

验证服务：https://yugan-mahjong-web.onrender.com/api/health 。登录入口：https://yugan-mahjong-web.onrender.com/#/login 。完整服务代码保存在 frontend-v2/server/。

## 每次更新网页的操作

在实际使用的项目目录打开终端，确认分支为 feature/frontend-experience。保存代码，运行构建和测试后提交，最后执行 git push origin feature/frontend-experience。

推送后，在 GitHub 仓库的 Actions 页面打开 Deploy Mahjong to GitHub Pages：

1. Build Mahjong Website 安装依赖，构建新版并运行全部功能测试。
2. 构建时写入 deployment.json，其中 commit 是本次推送的完整提交号。
3. Deploy Mahjong Website 将构建结果部署到原有 Pages 网址。
4. Verify published website revision 自动读取线上 deployment.json，确认提交号与本次一致。
5. 整个工作流显示绿色后，打开原网址；如浏览器保留旧页面，使用 Ctrl+F5 刷新。

如果只需重新部署同一份代码，可以在 Actions → Deploy Mahjong to GitHub Pages → Run workflow 中选择 feature/frontend-experience。

## 完整服务的部署与维护

需要一台可运行 Node.js 或 Docker 的服务器，GitHub Pages 自身无法运行这些接口。不要把本机账号数据、密码、访问令牌或 server/data/ 上传到 GitHub。

### 使用 Docker 部署完整服务

在服务器获取 feature/frontend-experience 分支，进入仓库根目录：

~~~sh
git clone --branch feature/frontend-experience https://github.com/ztttttttian/yugan-mahjong-web.git
cd yugan-mahjong-web
docker compose up -d --build
~~~

compose.yaml 会运行网页和账号服务，开放8080端口，并用 mahjong-data 数据卷保存账号、房间和棋谱。更新代码后再次执行 git pull --ff-only 和 docker compose up -d --build。保留数据卷，不要执行 docker compose down -v。

也可以在 frontend-v2 目录使用 Node.js 24：先执行 npm ci、npm run build，再设置 HOST=0.0.0.0、PORT 和 MAHJONG_DATA_DIR，最后运行 npm start。MAHJONG_DATA_DIR 应放在会长期保留、可备份的目录。

为完整服务绑定自己的HTTPS网址。使用反向代理时保留原始Host和Origin，允许长连接并关闭 /api/rooms/ 下事件流的代理缓冲。通过 /api/health 确认服务返回 ok:true，再实际测试两账号注册、登录、进房和出牌同步。

### 让现有 Pages 网址接到完整服务

1. 打开 GitHub 仓库 Settings → Secrets and variables → Actions → Variables。
2. 新建 Repository variable，名称为 ONLINE_APP_URL，值为完整服务的HTTPS网址。
3. 在 Actions 手动运行 Deploy Mahjong to GitHub Pages，选择 feature/frontend-experience。
4. 部署成功后，原Pages首页继续提供单机功能；点击登录、加入房间或联机牌局时，会转到完整服务的相应页面。账号验证和Cookie都在完整服务同源进行。
5. 检查线上 deployment.json 的 onlineAppUrl 字段，再验证注册登录和好友邀请链接。

ONLINE_APP_URL 是公开访问的网址，不应填写密码、密钥或任何令牌。目前没有服务器时，保持此变量为空，页面会如实显示账号服务尚未接入。
