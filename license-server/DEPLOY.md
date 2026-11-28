# VocabFlow 正式商业授权（开发分支）
未部署，禁止直接合并到 main。已有 VF1 试用码在此分支不会激活；无正式买家，无需兼容迁移。
1. 由符合服务条款的账号持有人创建 D1，替换 wrangler.toml 的 database_id；在本目录运行 npx wrangler d1 execute vocabflow-license --remote --file=schema.sql。
2. 使用本地 Node.js 生成 ES256 签名密钥：node generate-keys.mjs。私钥通过 npx wrangler secret put LEASE_PRIVATE_JWK 设置，随机管理口令通过 npx wrangler secret put ADMIN_TOKEN 设置。不要把输出、卡密或口令提交到 GitHub。
3. npx wrangler deploy，取得 HTTPS API 地址。将地址和公钥填入根目录 license-config.js（只有公钥可公开）。先通过临时测试站验证大陆网络、iOS Safari、安卓 Chrome、PWA、断网和换机。
4. admin.html 输入 API 地址与管理口令，批量生成卡密。每行 code 与 recovery 必须随同一个订单交付；CSV 含秘密，离线保管，不上传公开仓库。若网络错误，可能有已创建但未收到的未发放卡密，不会重复发货。
5. 选择支持独立库存和合规收款的自动发货平台；目前没有订单平台集成，也未核实小红书能力。
6. 授权为永久购买、一次一个浏览器实例；恢复密钥可在新机换机，每个从首次换机起算的30天窗口最多两次。旧设备离线最多仍能使用至签名租约过期。浏览器数据被清理时需恢复密钥。无法防止修改公开的静态网页或复制设备存储；不是硬件级 DRM。正式上线前配置 API 限流、备份、监控、隐私说明和客服恢复流程。
7. 题库每累计新增1500题做集中验收，新增题仍需基础正确性与格式验证。本次不改题库。
