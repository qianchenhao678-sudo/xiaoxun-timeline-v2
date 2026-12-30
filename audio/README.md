# 音乐文件夹

当前放的是两首选定的 **Scott Buckley** 作品，授权为 **Creative Commons Attribution 4.0（CC BY 4.0）**，不是 CC0，发布时请保留下面的署名。

## 当前曲目

- 主曲：`scott-buckley-amberlight.mp3`
  - 曲名：**Amberlight**
  - 风格：钢琴 + 弦乐，温暖、柔和、带一点吉卜力式的怀旧治愈感
  - 来源：<https://www.scottbuckley.com.au/library/amberlight/>
  - 处理：做了响度统一（约 −20.5 LUFS），转码为 128 kbps MP3；时长约 4:43，播放音量 `0.6`。
- 终章曲：`scott-buckley-inbound.mp3`
  - 曲名：**Inbound**
  - 风格：管弦乐逐步推进，后段铜管与弦乐一起推向昂扬的高潮
  - 来源：<https://www.scottbuckley.com.au/library/inbound/>
  - 处理：做了响度统一（约 −18.0 LUFS），转码为 128 kbps MP3；时长约 4:04，播放音量 `0.9`。
  - 说明：`content.js` 里把它设在终章从第 123 秒开始播放；爱心出现时正好进入后段高潮。想从头播放可以把 `startAt` 改回 `0`。本地预览服务器和离线缓存已处理音频 Range 请求，支持从指定秒数开始。

## 署名（CC BY 4.0）

> Music: "Amberlight" by Scott Buckley - released under CC-BY 4.0. <https://www.scottbuckley.com.au/library/amberlight/>
>
> Music: "Inbound" by Scott Buckley - released under CC-BY 4.0. <https://www.scottbuckley.com.au/library/inbound/>
>
> Loudness adjusted and re-encoded for this site.

这两首音频已经做了响度统一和转码，上面也注明了改动。要公开发布这个页面时，请把这段署名保留在页面可见位置，或放在项目自带的署名页面里。

## 换成你合法拥有的音乐

`content.js` 的 `music` 配置里可以直接换路径：

```js
music: {
  fadeMs: 1500,
  main: {
    src: "audio/你的主曲.mp3",
    volume: 0.6,
    loop: true
  },
  finale: {
    src: "audio/你的终章曲.mp3",
    volume: 0.9,
    loop: false,
    startAt: 0,
    cue: "finale"
  }
}
```

- 推荐 MP3 格式；当前两首已压到 128 kbps，单曲约 3.9–4.5 MB，更适合手机按需流式播放。
- QQ 音乐会员的“下载到本地”通常是加密缓存（`.mflac/.mgg/.qmc*`），不能直接放进网页。只有普通的 `.mp3/.m4a/.flac` 文件才能用；已购音乐是否提供官方导出，以 QQ 音乐当前客户端的实际入口为准。
- `main`：从点击封面进入房间后开始，循环播放，直到进入终章。
- `finale`：`cue` 可以是 `"finale"`（一进终章就切）、`"collapse"`（照片开始坍缩时切）、`"heart"`（爱心出现时切）。
- 如果换成完整歌曲，可以用 `startAt` 指定从第几秒开始播放高潮段；如果换成短尾奏，保持 `0` 即可。
- 替换音频后，把 `sw.js` 里的 `CACHE_NAME` 版本号加一即可；音频按需流式加载，不在 Service Worker 安装阶段预缓存。
- 替换后请按新音频的响度重新试听，调整 `main.volume` 和 `finale.volume`。当前两首文件的音量是 `main: 0.6`、`finale: 0.9`，这两个值只适合当前已经做过响度处理的文件。
