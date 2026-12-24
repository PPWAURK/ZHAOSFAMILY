# 出事怎么办（单人维护版）

最后核对：2026-12-24（命令都在生产机上看过状态，没有演练过的会标出来）。冒烟测试可以随时手动跑：`ops/smoke-test.sh https://api.zhaosfamily.com/api`。

- 生产机：`ssh -i ~/.ssh/zhao_deploy ubuntu@152.228.137.101`（sudo 免密）。后端目录 `/opt/zhao-family`。
- 后端接口：`https://api.zhaosfamily.com/api`；网页：`https://zhaosfamily.com`（OVH 共享主机，静态文件）。
- 容器：`zhao-family-backend`（`restart: always`）、`zhao-family-mysql`、`zhao-family-redis`、`n8n`、`n8n-postgres`（后几个 `unless-stopped`）。Docker 开机自启，服务器重启后它们会自己起来。
- 不要对着 `51.178.46.102`（`vps-de782b8a`）排查，那是旧环境，已下线。

## 1. 先判断哪里坏了（2 分钟）

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://api.zhaosfamily.com/api/health   # 后端，应为 200
curl -s -o /dev/null -w '%{http_code}\n' https://zhaosfamily.com/                  # 网页
```

- 后端非 200 → 第 2 节。网页打不开或白屏 → 第 3 节。
- 网页报 CORS 错误，多半是后端挂了：后端不通时 nginx 的 502 没有 CORS 头，浏览器会误报成 CORS。先看后端。
- Sentry（组织 `zhao-groupe`）看有没有新错误；邮件里有 5xx 告警也是同一件事。

## 2. 后端挂了或行为不对

```bash
ssh -i ~/.ssh/zhao_deploy ubuntu@152.228.137.101
docker ps --format '{{.Names}} {{.Status}}'
docker logs zhao-family-backend --tail 100
```

1. 容器没在跑或一直重启：看日志里的报错。常见原因是 `apps/backend/.env` 缺变量、数据库或 Redis 连不上。
2. 只是卡住：`docker restart zhao-family-backend`。
3. Redis 挂了：`docker restart zhao-family-redis`（只存在线状态，丢了没关系）。
4. 刚部署完就坏：部署工作流会先做健康检查，再跑 `ops/smoke-test.sh`（4 个只读请求：健康接口、一个公开列表、两个不带令牌应返回 401 的接口），任何一项不通过都会自动换回上一个镜像。冒烟测试没覆盖到的功能出问题，不会自动回滚，走下面的手动回滚。

### 手动回滚到上一个版本

镜像在服务器上留着旧版本（标签是 git 提交号），不用重新下载：

```bash
docker images ghcr.io/ppwaurk/zhao-backend --format '{{.Tag}} {{.CreatedSince}}'   # 按时间找上一个好版本
cd /opt/zhao-family
IMAGE_TAG=<提交号> docker compose -f docker-compose.backend.yml up -d
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3002/api/health
```

- `IMAGE_TAG` 必须设，不设会用 `:latest`，那个标签不一定是你想要的。
- 回滚**不会撤销数据库迁移**。如果出问题的版本带了新迁移，先判断旧代码能不能在新表结构上跑；不能的话要手动改库或从备份恢复（第 4 节）。
- 只有部署时勾了 `apply_migrations` 才会先备份到服务器的 `~/backups/premigrate_<时间>.sql.gz`；平时的恢复点是夜间备份。
- 确认没问题后，把 main 上的出问题提交 revert 掉，否则下一次部署又会带回去。

## 3. 网页坏了

网页是静态文件，部署是往主机上覆盖上传，不删旧文件。没有「回滚按钮」：

1. 在 main 上 `git revert` 出问题的提交并合并，推送后 `Deploy Web` 会自动重新部署（改了 `apps/web` 或 `packages` 才会触发）。
2. 或手动触发：GitHub → Actions → Deploy Web → Run workflow（选出问题前的分支或提交也行）。
3. 网页上传失败且提示主机密钥：检查 `WEB_SFTP_KNOWN_HOSTS`，故意设成不放行未知主机。

## 4. 数据丢了或库坏了

按 `ops/backup/RESTORE.md` 恢复，数据库、上传文件、n8n 都演练过（2026-12-23）。要点：

- 备份在服务器 `/home/ubuntu/zhao-backups/`（留 7 天）和 R2（`RCLONE_DEST`，近 30 天每份加每月第一份）。
- 恢复前先在一次性容器里试导入，别直接覆盖生产库。
- 恢复 n8n 的凭据需要加密包里的 `n8n-config`，要用 age 私钥；私钥放在你的密码管理器里（**确认你已经存好了**）。
- 不要对管理 `zhao-family-mysql` 的 infra compose 文件（`docker-compose.prod.yml`）执行 `down`。

## 5. 备份没发成功邮件

```bash
tail -30 /home/ubuntu/zhao-backups/backup.log
ZHAO_BACKUP_ENV_FILE=/home/ubuntu/zhao-backups/backup.env /opt/zhao-family/ops/backup/zhao-backup.sh   # 手动跑一次
```

- 触发方式是 cron（每天 02:30 UTC），不是仓库里的 systemd 文件。
- 日志里每晚有一行 `Failed to read versioning status ... 403`，是 rclone 清理时查桶版本被拒，不影响备份和清理，不用处理。
- 清理策略和任何 R2 删除，改之前先想清楚：删掉的备份找不回来。

## 6. 密钥或账号出问题

- 密钥与凭据的位置清单在 Obsidian 的 `ZHAO Family 密钥与凭据清单`（只有名字和位置，没有值）。
- 怀疑令牌泄漏：先到对应服务作废并重发，再更新 GitHub secret、EAS secret 或服务器 `.env`，最后重新部署。
- 服务器 `.env` 文件权限应是 600。

## 7. 事后

- 把发生了什么、怎么修的，补一行到 Obsidian 的 `wiki/log.md`。
- 有新的坑，就更新这一页。
