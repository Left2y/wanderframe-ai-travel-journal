# Wanderframe AI 旅行拼贴画板

Web 版 v0.1：面向旅行创作者的自由拼贴画板。用户先上传或选择照片，再用 AI 生成的背景、贴纸、人物抠图和拍立得素材在无限画布上自由布置，最后按选区导出分享图。

## 运行

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:5178`。

## v0.1 内容

- 默认使用 `public/demo-photos-generated` 中由 image2 / GPT Image 生成的公开版旅行照片素材；本地原始 `demo照片` 目录不纳入仓库。
- 以自由画布为主，支持缩放、平移、框选、单选、拖动、缩放、旋转、打组、解组和选区导出。
- 左右栏为悬浮素材栏和属性栏，避免遮挡画布主体。
- 长图视觉从“规则化生成器模板”调整为“AI 拼贴手帐”：标题、日期、路线和便签都尽量融入生成的纸张/票根/贴纸背景。
- 后续生图、免扣素材、人物抠图主路径按 image2 / GPT Image 接入。
- 浏览器本地读取上传照片，生成预览缩略图、拍摄时间、尺寸和可用的 JPEG EXIF GPS。
- 按日期分组，生成每日路线/时间线，并标记适合上传给 AI 的候选照片。
- `POST /api/ai/trip-draft` 只接收候选缩略图和结构化行程信息，不默认上传原图。
- 返回精选照片 id、旅行标题、每日文案和路线节点标签。
- 支持编辑标题、开场文案、每日景点、选中照片、配色、贴纸、地图显示，并导出 PNG/JPEG 长图。
- 长图拼贴背景使用 GPT Image 生成资产：`public/generated-assets/journal-collage-v02.png`。

## 云端 AI

本地开发时默认使用确定性的 `mock-cloud-ai`，不需要外部服务。接入真实云端 AI 时，用环境变量指定接口：

```bash
AI_PROVIDER_URL="https://your-ai-service.example.com/trip-draft" npm run dev
```

如需鉴权，可以再加 `AI_PROVIDER_TOKEN`。外部服务收到的 JSON 与 `/api/ai/trip-draft` 一致，并返回：

```json
{
  "provider": "external-cloud-ai",
  "selectedPhotoIds": ["photo-id"],
  "title": "旅行标题",
  "introCaption": "短开场文案",
  "days": [
    {
      "id": "day-2026-03-28",
      "dateKey": "2026-03-28",
      "caption": "每日短文案",
      "spotLabels": [{ "id": "route-photo-id", "name": "景点标签" }]
    }
  ],
  "privacy": {
    "receivedPhotos": 10,
    "receivedOriginals": 0,
    "receivedOnlyCandidateThumbnails": true
  }
}
```

如果外部服务失败，开发服务会回退到本地模拟 AI，保证界面仍可使用。
