# 绮窗 · La Nuit de Verre & d'Or — 设计定稿

日期：2026-12-24  
目标：为圣诞节制作一个可交互、可留存、可被反复观看的 Three.js 微缩场景网页。

## 1. 意图

不是再做一个「雪地 + 圣诞树 + 彩灯」的模板首页，而是造一件值得停在屏幕前看很久的节日物件：
一只放在深色胡桃木桌上的旧式钟罩，罩内藏着一座十二月深夜的小城。

叙事一句话：

> 十二月的风停在窗外。玻璃罩里，一座小城正亮着灯。

用户进入页面时先看到整件作品，随后可以拖拽环视、靠近查看局部、摇动钟罩落雪、打开原创音乐盒，
在树梢挂一张自己的心愿签，并把当前画面带框保存为一张节日明信片。

## 2. 目标与边界

### 目标

- **艺术指导优先**：画面像一幅有明确摄影、字体、色彩与材质执念的节日杂志跨页，而非组件库拼装。
- **模型经得起靠近**：星愿树有逐根生成的针叶与不规则枝形，小镇建筑有屋脊、山墙、木筋、窗棂、烟囱、积雪，
  湖面有滑冰者与冰痕，玻璃罩有真实的高光与 Fresnel 边缘，材质有木纹、雪粒、黄铜与玻璃的差异。
- **有生命的场景**：飘雪、精灵灯呼吸、烟囱薄烟、冰上滑行的人、缓慢的钟罩反光、音乐盒声场。
- **有意义的互动**：四段镜头、摇雪、心愿签、音乐盒、明信片导出，不为了「炫技」到处塞悬浮 UI。
- **工程可靠**：Vite + TypeScript + 原生 Three.js，无外部图片/模型/音频请求；构建产物本地可运行；
  对 WebGL 不可用、`prefers-reduced-motion`、移动端、键盘与低性能设备有兜底。

### 非目标

- 不做多页站点、登录、电商、后端数据、真实社交分享。
- 不引入外部 3D 模型库或图片素材来「借»现成的节日感。
- 不堆叠无意义的 HUD、玻璃卡片、霓虹渐变、Emoji、通用圣诞老人插画。

### 反目标

- 紫色/靛蓝渐变、发光渐变标题、玻璃拟态卡片、三列功能卡、emoji、无理由的胶囊按钮。
- 过度对称、过度高饱和红绿、均匀发光的「游戏场景」、塑料感球体、每个物体都 bloom。
- Inter / Space Grotesk / Fraunces / Cormorant 这类自动档字体组合。
- 素材图库式的「完美但无记忆点」圣诞画面。

## 3. 参考与取法

以下资料只借方法，不复制作品：

1. **Diptyque — Une Nuit de Cire et d’Or / Exhibition（2025）**  
   https://exhibition-magazine.com/projects/diptyque-noel-2025  
   取法：纸雕/书本式层层展开的「分镜」概念；手作质感与温润叙事。落到本项目中为「钟罩内一座完整小城」的尺度反差。
2. **Kensington Palace Christmas — Owl’n’Wolf**  
   https://www.owlnwolf.com/projects/kensington-palace-christmas  
   取法：光穿过层层负形形成的空间感；主色只有白、深底、少量金色时反而更隆重。落到本项目为深松绿/墨黑舞台与单一暖金光池。
3. **Dior Carousel of Dreams at Saks — Studio McGuire**  
   https://www.studiomcguire.com/diorsaks  
   取法：把微缩立体橱窗当作舞台，细节的密度来自手工艺而不是滤镜。落到本项目为把钟罩当作剧场来布光。
4. **Dior Montaigne Christmas windows — Dune(s) Corp.**  
   https://dunescorporation.fr/midnight-dior  
   取法：在微型体量里做分层光——窗光、星点、局部高光，而非一片泛光。落到本项目为窗内灯光、路灯照片、树梢星芒三级亮度。
5. **The Vienna Christmas Tree / Little Christmas / The Advent Cabinet 等 WebGL 节日页面**  
   https://www.awwwards.com/sites/the-vienna-christmas-tree ，  
   https://www.awwwards.com/sites/little-christmas ，  
   https://www.takramerdesigns.com/websites/advent  
   取法：可互动的「物件 / 玩具」比「网站首页」更耐看；动作要有触感。
6. **Codrops — Creating the Effect of Transparent Glass and Plastic in Three.js**  
   https://tympanus.net/codrops/2021/10/27/creating-the-effect-of-transparent-glass-and-plastic-in-three-js/  
   取法：玻璃的读感来自反射高光与边缘，而不是均匀透明；环境贴图决定反光质量。
7. **Codrops — Exploring Procedural Geometry with Three.js and WebGPU**  
   https://tympanus.net/codrops/2026/08/11/exploring-procedural-geometry-with-three-js-and-webgpu/  
   取法：先做「房间/环境」，物体才会发光；硬边高光、冷暖分离、后处理只做最后 10%。
8. **Ahmad Shadeed — The web is losing its personality**  
   https://ishadeed.com/article/web-personality/  
   取法：内容先行，品牌有自己的性格；导航等通用模式不强行标新，但字体、调色、编排要承担识别度。
9. **Layr Design Reference — Visual slop catalog**  
   https://layr.design/reference/layr-001-intentionality/visual-slop  
   取法：配色要像有角色分工的设计系统，而非「默认的现代感」；警惕通用字体、AI 紫、无理由渐变。
10. **Abduzeedo / Behance 上手工纸艺圣诞橱窗与旧式百货橱窗的公开案例（检索资料）**  
    取法：尺度夸张的日常物、真实材质对比（纸/木/黄铜/玻璃）、克制的红绿。

## 4. 三个方向与取舍

| 方向 | 画面 | 优点 | 代价 / 为何不选 |
| --- | --- | --- | --- |
| A. 直接做一个雪地圣诞村，页面滚动浏览 | 大片雪原、松林、木屋、镜头飞行 | 易做满屏氛围，技术风险低 | 同质化最高，容易落入「AI 生成的圣诞首页」；模型密度难在单屏建立焦点 |
| B. 在胡桃木桌上的玻璃钟罩里做一座微缩冬夜小镇（选定） | 近景物件、深色舞台、黄铜与玻璃、教堂/湖/树/火车 | 天然有「剧场」边界和尺度反差；一次看全，靠近更有细节；互动都能围绕一件物件发生 | 玻璃与高密度模型要更细致地控制性能；镜头范围要克制 |
| C. 全屏首人称冰雪森林，带剧情章节 | 沉浸式、镜头推进 | 视觉冲击强，制作成本与眩晕风险都高 | 会弱化「圣诞」本身的节庆物件感；移动端不友好；时间不够打磨细节 |

**决定：B。** 把「观看一件精工制作的节日摆件」作为核心体验；跨页编辑式文字负责情绪与导览，
场景本身承担全部魔法，不靠 UI 装饰抢戏。

## 5. 视觉系统

### 色彩（分工明确）

| 角色 | 色值 | 用途 |
| --- | --- | --- |
| Nuit（夜色底） | `#06100e` | 舞台、底色，偏松绿的黑，而非蓝紫黑 |
| Sapin（冷杉） | `#123229` | 墙面、暗部、丝绒 |
| Cire（蜡烛金） | `#e9c889` | 主文字、灯、星、玻璃高光 |
| Or vieilli（旧金） | `#aa7f43` | 黄铜、细线、铭牌、边框 |
| Ivoire（象牙） | `#f1e8d4` | 纸签、主要阅读文字 |
| Grenat（石榴红） | `#7e2328` | 丝带、小屋、果实；仅作点睛 |
| Rouge cire（火漆） | `#c9492d` | 少量交互强调与火漆印 |
| Glace（冰青） | `#b9d6d8` | 玻璃边缘、雪影里的冷色，不作为大面积主色 |

比例：85% 深底 + 12% 金/象牙/雪 + 3% 红绿；高饱和色只用于灯、玻璃果与火漆。

### 字体（每个都有理由）

- **Italiana**：巴黎旧式招牌与时装刊物式的高对比几何，字重轻，适合作为法文刊头 / 章节字。避免常规的 Cormorant / Playfair。
- **站酷小薇（ZCOOL XiaoWei）**：中文标题「绮窗」用其细长、古雅但带一点雕塑感的字形，和 Italiana 的装饰线有亲缘，不是默认宋体。
- **Karla**：UI、说明、按钮用的 grotesque，带一点人情味，不与标题争艳。
- **Noto Sans SC 400**：中文小字可读性兜底，避免系统字体差异。

等级：标题极大且留出大量负空间，正文克制到 14–17px，标签使用宽字距大写，几乎不用胶囊形。

### 版式

- 桌面 1440×900 基准：左侧约 32% 容文字，右侧留给物件；四边有细金线/记号。
- 物件偏右 6–8vw，位于由巨大暖金色月轮与深色拱线构成的舞台前。
- 顶栏：左侧小刊头；中间期号；右侧声音 / 明信片（无填色按钮）。
- 右侧细竖排四个镜头编号；底部左侧操作提示；右下音乐盒开关。所有结构以细线而非卡片分区。
- 移动端：标题在上部、物件在中部，镜头切换横向滚动；无横向溢出，点击区 ≥44px。

### 标志性元素

- **“25”星芒记号**：由一条金细线和一颗四芒星构成，贯穿挂签、铭牌、导出自制明信片。
- **黄铜铭牌**：刻 `LA NUIT DE VERRE & D’OR — N° 25 — MMXXVI`，是物件的手工证据。
- **火漆印**：心愿签确认态、明信片封印使用，不做通用圆角卡片。
- **星尘雪**：雪里极少量的金色闪粒，只在转身角度闪现。

## 6. 场景构成

坐标尺度：1 单位约等于 10cm 的摆件尺度，钟罩半径约 2.88、穹顶顶点约 4.23。

- **舞台**：墨绿墙面、三个层次的大拱线/月轮、深色胡桃木桌面、远处少量失焦暖光点；
  真实 3D 桌面+圆月 backdrop 保证镜头轻移时有视差。
- **钟罩**：车削胡桃木底座 + 三道黄铜箍 + 铭牌 + 穹顶玻璃（Fresnel + 环境反射 shader）+ 顶部黄铜/水晶钮。
- **微缩地景**：不规则圆丘雪地（由噪声位移顶点、法线贴图与雪面闪点组成）、冰湖与滑冰者、
  一条从前景通向树下的卵石小径、三段矮石墙与 3 盏维多利亚路灯。
- **星愿树（主角）**：约 2.6m 高，程序化生成 14 层不规则下垂枝、50k± 根实例化针叶、
  200+ 簇积雪、螺旋酒红丝带（平面带状几何）、金珠链、五类吹制玻璃球（红宝石/翡翠/香槟/夜蓝/珍珠）、
  小铜钟、140+ 暖白与少量彩色灯、八芒星树顶。前后左右均有装饰。
- **教堂**：哥特式小屋，尖拱彩窗与玫瑰窗为发光贴图，石墙、扶壁、屋脊雪、钟楼与尖顶。
- **联排屋 3 栋 + 钟表匠店 1 栋**：木筋立面、陡坡屋顶、老虎窗、烟囱与薄烟、暖窗、招牌、门廊与花箱。
- **其他**：树下堆叠礼盒（墨绿/象牙/酒红与缎带蝴蝶结）、湖中倒影、路灯在雪上的光池、
  傍晚的灯串。
- **活物**：两位滑冰者（缓慢椭圆滑行，带细微起伏）；一列小火车若性能允许则作为加分，
  否则以教堂钟摆/烟雾与灯光呼吸保持生命感。**小屋烟囱薄烟、雪粒、灯光呼吸为必做。**
- **雪**：罩内 1600± 粒子，六出雪花纹理，CPU 轻量更新 + 旋流；摇动时获得能量并上扬；
  另有覆盖雪面的细小闪点。

## 7. 交互与状态

| 交互 | 触发 | 反馈 | 键盘/无动效 |
| --- | --- | --- | --- |
| 环视 | 桌面拖拽 / 触摸拖拽 | 阻尼旋转，限制方位角与俯仰角，8 秒无操作后极慢归位/漂移（可关） | 方向键聚焦后可用，或直接使用镜头按钮 |
| 靠近 | 滚轮 / 双指捏合 | 7.2–12.5 距离限制，不穿玻璃、不穿建筑 | +/- 镜头按钮 |
| 四个镜头 | 右侧 01–04 或移动端底部条 | 600–900ms 缓动到「雪夜全景 / 星愿树 / 镜湖 / 灯火人家」；标题下注解随镜头变化 | 按钮即可；reduced-motion 直接切换 |
| 摇雪 | 点击玻璃罩（非拖拽）或「落雪」按钮 | 雪花被上扬旋流带动约 4 秒衰减，玻璃有轻微星芒，不误触镜头 | 独立按钮可完成 |
| 音乐盒 | 右下开关 | 首次点击创建 AudioContext；原创 3/4 拍八音盒小曲 + 极轻环境声；离开标签页暂停；开关状态仅存于内存 | 按钮 aria-pressed |
| 写心愿签 | 主 CTA | 象牙纸卡、姓名（可选）+ 愿望 ≤48 字；提交后挂到树上的锚点、旋流+铃声；localStorage 持久化 | 原生表单 + Esc 关闭 + 焦点回退 |
| 明信片 | 顶栏相机按钮或 `P` | 当前画面 + 印刷边框 + 日期 + 题句合成 1600×1000 PNG 下载 | 按钮可完成 |
| 低动态 | OS `prefers-reduced-motion` | 停止自动环视、大幅降低降雪和闪烁、无入场遮罩动画、镜头切换直接到位 | 自动生效 |
| 低性能 | 自适应 + `?quality=low` | DPR 降档、关闭 Bloom、减少雪量与 MSAA | 自动生效 |
| WebGL 不可用 | 启动检测 | 展示预渲染静态海报（由真实场景导出）+ 故事文案 + 联系我们式的说明，不出现空白 | 内容仍可读 |

所有状态不依赖框架：一个小的 `Experience` 类 + 事件总线 + 局部 DOM 绑定。心愿与偏好存
`localStorage`（键：`qichuang-wishes-v1`, `qichuang-music-v1`），失败时静默降级。

## 8. 技术方案

- **栈**：Vite 7 + TypeScript 5 + Three.js（最新稳定版）+ `EffectComposer` / `UnrealBloomPass` / `OutputPass`。
  字体来自 npm 的 `@fontsource` 本地打包。无运行时外部请求。
- **模块**（每块 < 400 行，可单独测试）：
  - `src/main.ts`：DOM 绑定、Experience 生命周期、加载/入场、错误与降级。
  - `src/experience/Experience.ts`：renderer/scene/camera/composer/controls/loop/resize/quality。
  - `src/experience/World.ts`：装配并持有各装置，统一 update。
  - `src/experience/sets/Stage.ts`：背景舞台、桌面、桌面光晕、环境贴图/远景。
  - `src/experience/sets/SnowGlobe.ts`：底座、黄铜构件、玻璃罩与 glass shader。
  - `src/experience/sets/Terrain.ts`：雪地、冰湖、石板路、灯柱、光池。
  - `src/experience/sets/WishTree.ts`：树、针叶、装饰、灯、积雪、星顶、心愿签挂点。
  - `src/experience/sets/Architecture.ts`：教堂、联排屋、烟囱烟。
  - `src/experience/sets/Skaters.ts`：冰上人物、冰痕。
  - `src/experience/sets/Weather.ts`：罩内雪、闪尘、摇雪能量。
  - `src/experience/materials/factory.ts`：木/雪/石/瓦/黄铜/玻璃/灯等统一材质库。
  - `src/experience/utils/textures.ts`：Canvas 程序纹理（木纹、石、瓦、雪法线、标牌、花窗、雪花）。
  - `src/experience/utils/geometry.ts`：圆角盒、带状丝带、尖拱窗、合并辅助、确定性随机。
  - `src/experience/post.ts`：HDR target、Bloom、OutputPass、自定义调色/暗角/颗粒。
  - `src/audio/MusicBox.ts`：纯 WebAudio 八音盒 + 环境风声、原创乐谱、淡入淡出。
  - `src/ui/UI.ts`：镜头、心愿卡、Toast、导出、键盘。
  - `src/ui/postcard.ts`：离线 Canvas 合成明信片。
  - `src/core/store.ts`：localStorage 安全封装、emitter。
- **性能预算**：DPR ≤ 2（高）/ 1.25（中）/ 1（低），三角形 ≤ 350k，draw calls ≤ 450，
  点精灵 ≤ 2.4k，透明大面 ≤ 6；使用实例化/共享几何/共享材质；不对所有对象开启 castShadow。
  静态构图采样 3 档 FPS，必要时降级并写 QA 记录。
- **阴影与光照**：ACES Filmic，HDR half-float composer，DPR 1–2；
  月光方向光（冷）+ 桌面暖色主光（SpotLight）+ 树/教堂/屋群 3–4 个局部 PointLight；
  其他灯以 emissive + 光晕 sprite + 地面加色光池模拟，避免大量动态点光。
- **玻璃**：两层——自写 Fresnel/环境采样 shader 做主反射，背面薄壳补充轮廓；
  不开启全屏 transmission（作为性能与「罩内清晰」的取舍记录在案）。
- **玻璃后处理**：Bloom 阈值 ~0.9、强度 ≤0.45，防止整幅画面发糊；自定义胶片颗粒只作用于 3D 画布。
- **资源**：全部程序化生成；无 GLB/HDRI；字体与代码自托管。构建后 gzip 目标 <1.6MB（字体除外）。

## 9. 验收清单

- [ ] `pnpm build` 与 `pnpm typecheck` 通过，0 个控制台 error。
- [ ] 桌面 1440×900、笔记本 1280×800、移动 390×844 均无横向溢出，标题/按钮/场景不重叠，可操作。
- [ ] 首屏在 3 秒内可交互（本机，生产构建预览），无字体/图片外链失败。
- [ ] 画面检查：无紫色渐变、无玻璃卡片堆叠、无 emoji、无默认字体；树/屋/罩/台面细节可辨。
- [ ] 交互检查：拖拽/缩放受限、四个镜头正常、点击玻璃摇雪、许愿提交并持久化、音乐盒开关、
      明信片导出得到非空 PNG、reduced-motion、`?quality=low`、无 WebGL 兜底。
- [ ] 可访问性：按钮 label、焦点可见、弹窗有 role=dialog/aria-modal、Esc 关闭、对比度 ≥4.5（正文）。
- [ ] 三张真实场景截图与一份 QA 报告落盘，并在最终答复中引用。

## 10. 留给实现者的决定

- 树枝与积雪的具体密度、灯串的绕行曲线，按多次截图的构图微调；不牺牲树顶与教堂的轮廓可读性。
- 小火车如果挤占湖面/树下空间，则不加入；不以「功能多」牺牲构图。保留的动效优先级：
  雪 > 灯光呼吸 > 烟 > 滑冰者 > 玻璃微动 > 火车。
- 背景的月轮大小、拱线数量与位置，以 1440×900 的摄影式平衡为准，移动端另设镜头偏移。
- 音乐旋律为原创，可调；避免使用《Jingle Bells》等公共版权但过度熟悉的旋律，以免廉价化。
- 字体许可证与来源写入 `docs/REFERENCES.md`；若某字体加载失败，使用明确的 fallback 栈。
