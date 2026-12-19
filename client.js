window.__ModuleLoader__.load({
  id: '@local/novelai-studio',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useMemo } = React;

    const PLUGIN_ID = '@local/novelai-studio';
    const TAB_KIND = 'novelai-studio';
    const NS = 'novelaiStudio';
    const API_BASE = './api/novelai-studio';

    const SAMPLERS = [
      { id: 'k_euler_ancestral', label: 'Euler Ancestral' },
      { id: 'k_euler', label: 'Euler' },
      { id: 'k_dpmpp_2s_ancestral', label: 'DPM++ 2S Ancestral' },
      { id: 'k_dpmpp_2m_sde', label: 'DPM++ 2M SDE' },
      { id: 'k_dpmpp_2m', label: 'DPM++ 2M' },
      { id: 'k_dpmpp_sde', label: 'DPM++ SDE' },
      { id: 'ddim_v3', label: 'DDIM' },
    ];

    const NOISE_SCHEDULES = [
      { id: 'karras', label: 'Karras' },
      { id: 'exponential', label: 'Exponential' },
      { id: 'polyexponential', label: 'Polyexponential' },
      { id: 'native', label: 'Native' },
    ];

    const SIZE_PRESETS = [
      { key: 'size.portrait', short: '竖图', w: 832, h: 1216, rw: 10, rh: 14 },
      { key: 'size.landscape', short: '横图', w: 1216, h: 832, rw: 14, rh: 10 },
      { key: 'size.square', short: '方图', w: 1024, h: 1024, rw: 12, rh: 12 },
      { key: 'size.largeP', short: '大竖', w: 1024, h: 1536, rw: 9, rh: 14 },
      { key: 'size.largeL', short: '大横', w: 1536, h: 1024, rw: 14, rh: 9 },
    ];

    const UC_PRESETS = [
      { value: 0, key: 'uc.heavy' },
      { value: 1, key: 'uc.light' },
      { value: 2, key: 'uc.furry' },
      { value: 3, key: 'uc.human' },
      { value: 4, key: 'uc.none' },
    ];

    const DICTS = {
      zh: {
        'brand.title': 'NovelAI 绘图台',
        'waifu2x.upscale': '超分 2x',
        'waifu2x.preparing': '准备超分…',
        'waifu2x.saving': '保存中…',
        'waifu2x.title': 'Waifu2x 本地超分 (swin_unet_v3 / art · 2x)',
        'waifu2x.subtitle': '按需启动 WebGPU 本地超分并无损保留 NovelAI 元数据；平时不驻留后台，超分完成后自动销毁工作线程释放全部显存与内存。',
        'waifu2x.noise': '默认降噪',
        'waifu2x.noise.-1': '(-) 无降噪',
        'waifu2x.noise.0': '(0) 低降噪（推荐）',
        'waifu2x.noise.1': '(1) 中降噪',
        'waifu2x.noise.2': '(2) 高降噪',
        'waifu2x.cache': '本地缓存',
        'waifu2x.noCache': '尚未下载（首次超分时自动缓存）',
        'waifu2x.clearCache': '清理缓存',
        'waifu2x.checking': '正在检查缓存…',
        'brand.short': 'NAI 绘图台',
        'brand.desc': '修改提示词、切换画风与上游端点，直接生成 NovelAI 图片',
        'header.tooltip': '打开 NovelAI 绘图台',
        'tabs.studio': '画图',
        'tabs.presets': '画风预设',
        'tabs.gallery': '画廊',
        'tabs.settings': '上游与设置',
        'size.portrait': '竖 832×1216',
        'size.landscape': '横 1216×832',
        'size.square': '方 1024×1024',
        'size.largeP': '大竖 1024×1536',
        'size.largeL': '大横 1536×1024',
        'size.custom': '自定义',
        'uc.heavy': 'Heavy (强)',
        'uc.light': 'Light (轻)',
        'uc.furry': 'Furry Focus',
        'uc.human': 'Human Focus',
        'uc.none': 'None (无)',
        'card.preparing': '正在准备 NovelAI 绘图草稿…',
        'card.running': '正在执行 NovelAI 请求…',
        'card.openSidebar': '在侧边栏打开',
        'card.openFullStudio': '全屏工作台',
        'card.draftReady': '草稿已就绪',
        'card.inlineLoading': '正在加载绘画卡片…',
        'card.inlineUnavailable': '绘画卡片暂时无法加载，草稿可能已删除。',
        'card.inlineRetry': '重试',
        'card.generatedCount': '已生成',
        'card.expand': '展开',
        'card.collapse': '收起',
        'card.defaultTitle': 'NovelAI 绘图草稿',
        'card.styleLabel': '画风预设',
        'card.manageStyles': '管理画风',
        'card.applyStyle': '应用画风词',
        'card.showStylePrompt': '显示画风词',
        'card.endpointLabel': '上游端点',
        'card.promptLabel': '正面提示词',
        'card.promptSub': '场景 / 主体 / 光影',
        'card.promptPlaceholder': '输入场景、构图、光线、主体标签…（支持 Ctrl+Enter 快速生图）',
        'card.negLabel': '反向提示词（UC）',
        'card.negPlaceholder': '不想出现的元素…',
        'card.charsTitle': '多角色提示词',
        'card.addChar': '添加角色',
        'card.charLabel': '角色',
        'card.charPosPlaceholder': '角色正面描述（外貌、服饰、动作、表情…）',
        'card.charNegPlaceholder': '该角色专属反向词（可选）',
        'card.posLeft': '左',
        'card.posCenter': '中',
        'card.posRight': '右',
        'card.remove': '移除',
        'card.paramsToggle': '生成参数',
        'card.finalPreview': '合成后 Prompt',
        'card.model': '模型',
        'card.resolution': '分辨率预设',
        'card.modelAndSize': '模型与分辨率',
        'card.swapSize': '互换宽高',
        'card.customModel': '自定义模型 ID…',
        'card.customModelPlaceholder': '输入模型 ID（如 nai-diffusion-5-full）',
        'card.v5MediumHint': 'V5 Medium 节约模式：固定 14 步 · Euler Ancestral · CFG Rescale=0 · 官方固定 Heavy UC（自定义反向词不生效，可用 -3::tag:: 抑制；切回通常模式自动恢复原设置）',
        'card.v5MediumNegIgnored': 'V5 Medium 不支持自定义反向词（切回通常模式自动恢复）',
        'card.width': '宽 W',
        'card.height': '高 H',
        'card.steps': '步数 Steps',
        'card.scale': '引导 CFG',
        'card.cfgRescale': 'CFG Rescale',
        'card.sampler': '采样器',
        'card.noise': '噪声表',
        'card.seed': '种子 Seed',
        'card.seedHint': '0 = 随机',
        'card.randomSeed': '随机',
        'card.ucPreset': '内置 UC',
        'card.qualityToggle': 'Quality Tags',
        'card.varietyPlus': 'Variety+',
        'card.useCoords': '启用角色坐标',
        'card.generate': '生成图片',
        'card.generateQueueHint': '生成图片（等待期间可切换画风或改词再次点击排队生成）',
        'card.generateBatch': '生成多张',
        'card.batchCount': '生成张数',
        'card.concurrency': '并发',
        'card.imageUnit': '张',
        'card.queue': '生成任务与图片队列',
        'card.batchStopped': '已停止剩余任务；请先检查上游任务记录，不自动重试',
        'card.task.queued': '等待中',
        'card.task.running': '生成中',
        'card.task.error': '失败',
        'card.task.cancelled': '已取消',
        'card.generating': '生成中',
        'card.generatingSub': '正在向所选上游请求渲染…',
        'card.canvasEmptyTitle': '实时出图画布',
        'card.canvasEmptySub': '在左侧调整提示词、画风与参数，点击「生成图片」即可在此预览。',
        'card.cancel': '取消',
        'card.cancelled': '已取消本次生图请求。',
        'card.saveDraft': '保存草稿',
        'card.saved': '已保存',
        'card.regenerate': '再抽一张',
        'card.lockSeed': '固定 Seed',
        'card.setStyleCover': '设为画风封面',
        'card.coverUpdated': '已设为封面',
        'card.download': '下载 PNG',
        'card.zoomImage': '查看大图',
        'card.noTokenOfficial': '当前官方端点未配置 API Token',
        'card.noTokenCustom': '当前第三方端点未保存 Token（若该上游需鉴权请先配置）',
        'card.goSettings': '去配置 Token',
        'card.charsCount': '字符',
        'card.stylePrefix': '前置',
        'card.styleSuffix': '后置',
        'card.styleNeg': '反向追加',
        'card.stylePosShort': '正',
        'card.styleNegShort': '反',
        'card.selectStyle': '选择画风预设',
        'card.noExtraStyle': '当前为纯手写模式，不追加固定画风词。',
        'card.newBlank': '清空',
        'card.recentDrafts': '最近草稿…',
        'card.unnamedDraft': '未命名草稿',
        'card.privacyBlur': '隐私遮罩',
        'presets.title': '画风预设库',
        'presets.subtitle': '配置可复用的固定正面/反向提示词与推荐参数，画图时一键切换',
        'presets.add': '新建画风',
        'presets.export': '导出',
        'presets.import': '导入',
        'presets.setDefault': '设为默认',
        'presets.isDefault': '默认画风',
        'presets.edit': '编辑',
        'presets.duplicate': '复制',
        'presets.delete': '删除',
        'presets.confirmDelete': '确认删除?',
        'presets.name': '画风名称',
        'presets.nameRequired': '请填写画风名称',
        'presets.saved': '画风预设已保存',
        'presets.imported': '导入成功',
        'presets.desc': '简介说明',
        'presets.prefix': '固定正面提示词前缀（拼在场景词最前）',
        'presets.suffix': '固定正面提示词后缀（拼在场景词最后）',
        'presets.neg': '固定追加反向提示词（可选）',
        'presets.overrides': '推荐参数覆盖（留空则沿用当前参数）',
        'presets.inheritModel': '沿用当前模型（不覆盖）',
        'presets.save': '保存画风',
        'presets.cancel': '取消',
        'presets.useNow': '选用',
        'presets.cover': '画风预览封面',
        'presets.uploadCover': '上传封面',
        'presets.changeCover': '更换',
        'presets.clearCover': '清除',
        'presets.pickGallery': '从画廊选择',
        'presets.noCover': '上传封面',
        'presets.dragHint': '拖拽卡片可调整画风顺序',
        'presets.reordered': '画风顺序已保存',
        'gallery.title': '本地画廊',
        'gallery.refresh': '刷新',
        'gallery.refreshing': '刷新中…',
        'gallery.empty': '还没有生成过图片。在对话中提出生图需求，或在「画图」页点击生成吧。',
        'gallery.loadToStudio': '重绘',
        'gallery.delete': '删除',
        'gallery.confirmDelete': '确认?',
        'gallery.copyPrompt': '复制词',
        'gallery.copied': '已复制',
        'settings.endpointsTitle': '上游 API 端点',
        'settings.endpointsSub': '支持 NovelAI 官方与多个第三方兼容中转自由切换，Token 加密存于本地凭证库',
        'settings.addEndpoint': '添加第三方端点',
        'settings.activeBadge': '当前使用',
        'settings.useEndpoint': '切换使用',
        'settings.test': '测试连接',
        'settings.testing': '测试中…',
        'settings.tokenConfigured': 'Token 已保存',
        'settings.tokenMissing': '未配置 Token',
        'settings.epName': '端点名称',
        'settings.epNamePlaceholder': '例如：自定义 NAI 中转 / 代理端点',
        'settings.epDesc': '备注说明',
        'settings.epGenUrl': '生图 API URL（如 https://xxx/ai/generate-image）',
        'settings.epAccUrl': '账户/余额查询 URL（可选，第三方可留空）',
        'settings.epAuthHeader': '鉴权 Header',
        'settings.epAuthPrefix': '鉴权前缀',
        'settings.epProxy': 'HTTP/HTTPS 代理（可选，如 http://127.0.0.1:7890）',
        'settings.epExtraHeaders': '额外请求头 JSON（可选）',
        'settings.epHeadersError': '额外请求头必须是有效的 JSON 对象',
        'settings.epToken': 'API Token / Key（安全存入本地凭证库）',
        'settings.epTokenPlaceholder': '输入新 Token（留空保持不变）',
        'settings.epTokenSavedPlaceholder': '已保存，留空保持不变',
        'settings.saveToken': '保存 Token',
        'settings.clearToken': '清除',
        'settings.tokenSaved': 'Token 已安全存入本地凭证库',
        'settings.tokenCleared': '已清除该端点 Token',
        'settings.saveEndpoint': '保存端点',
        'settings.endpointSaved': '上游端点配置已保存',
        'settings.generalTitle': '默认保存路径与参数',
        'settings.outputDir': '自定义图片保存目录（留空则存入工作区 novelai-outputs/）',
        'settings.saveGeneral': '保存默认设置',
        'settings.generalSaved': '默认设置已保存',
        'common.close': '关闭',
        'common.lightboxLabel': '图片大图预览',
        'common.prev': '上一张',
        'common.next': '下一张',
        'common.zoomIn': '放大',
        'common.zoomOut': '缩小',
        'common.zoomReset': '重置缩放',
        'common.showPrompts': '提示词与信息',
        'common.hidePrompts': '收起信息',
        'common.delete': '删除',
        'common.confirmDelete': '确认删除?',
        'common.stylePreset': '画风预设',
        'common.noStylePreset': '无画风（纯手写）',
        'common.positivePrompt': '正面提示词（场景 / 主体）',
        'common.finalPositive': '最终合成正面词（含画风）',
        'common.negativePrompt': '反向提示词（UC）',
        'common.finalNegative': '最终合成反向词（含画风）',
        'common.characters': '多角色提示词',
        'common.copy': '复制',
        'common.copied': '已复制',
        'common.copyImage': '复制图片',
        'common.copyingImage': '正在复制…',
        'common.copyImageFailed': '复制图片失败',
        'common.copyImageUnsupported': '当前环境不支持复制图片，请使用下载按钮保存图片',
        'common.empty': '（空）',
        'gallery.search': '搜提示词 / 标题 / Seed…',
        'gallery.allStyles': '全部画风',
        'gallery.star': '收藏',
        'gallery.unstar': '取消收藏',
        'gallery.starOnly': '★ 仅看收藏',
        'gallery.sessionOnly': '仅看当前会话',
        'gallery.noSession': '未检测到当前会话',
        'gallery.openFolder': '打开目录',
        'gallery.revealFile': '定位',
        'gallery.revealFileTip': '在文件夹中定位此图片',
        'gallery.deleteFile': '删除含本地文件',
        'gallery.clean': '清理未收藏',
        'gallery.cleanConfirm': '确认清理未收藏图片',
        'gallery.more': '加载更多（剩余',
        'gallery.remainingUnit': '张）',
        'gallery.noMatches': '没有匹配的图片',
        'refs.title': '参考图与垫图',
        'refs.precise': '角色 / 画风参考',
        'refs.img2img': '图生图垫图',
        'refs.upload': '上传图片',
        'refs.pick': '从画廊选图',
        'refs.asImg2img': '垫图',
        'refs.asPrecise': '参考',
        'refs.character': '角色外貌',
        'refs.character&style': '角色 + 画风',
        'refs.style': '仅画风',
        'refs.costume': '服装参考 (V5)',
        'refs.sameOutfit': '保留同套服装',
        'refs.enabled': '启用',
        'refs.strength': '强度 Strength',
        'refs.fidelity': '保真度 Fidelity',
        'refs.redrawStrength': '重绘强度 Strength',
        'refs.noise': '噪声 Noise',
        'refs.matchAspect': '匹配底图宽高比',
        'refs.mediumHint': 'V5 Medium 不支持精准参考，本次出图将自动切换为 V5 Full 通常模式（每张参考图 +5 Anlas）',
        'refs.missing': '参考图缺少已保存的图片，请重新上传',
        'coords.title': '2D 站位画板',
        'coords.openBoard': '站位画板',
        'coords.reset': '重置站位',
        'coords.tip': '分离站位开启坐标可防串色；拥抱/贴身交互建议关闭坐标以避免肢体畸变',
        'png.import': '导入原图反推',
        'png.imported': '已从原图导入提示词与参数',
        'png.onlyPng': '请选择 PNG 或 WebP 原图',
      },
      en: {
        'brand.title': 'NovelAI Studio',
        'waifu2x.upscale': 'Upscale 2x',
        'waifu2x.preparing': 'Preparing…',
        'waifu2x.saving': 'Saving…',
        'waifu2x.title': 'Waifu2x local upscaler (swin_unet_v3 / art · 2x)',
        'waifu2x.subtitle': 'On-demand local WebGPU upscaling preserves NovelAI metadata losslessly. No idle worker; the worker is destroyed after upscaling to release GPU and system memory.',
        'waifu2x.noise': 'Default denoise',
        'waifu2x.noise.-1': '(-) No denoise',
        'waifu2x.noise.0': '(0) Low (recommended)',
        'waifu2x.noise.1': '(1) Medium',
        'waifu2x.noise.2': '(2) High',
        'waifu2x.cache': 'Local cache',
        'waifu2x.noCache': 'Not downloaded (cached on first upscale)',
        'waifu2x.clearCache': 'Clear cache',
        'waifu2x.checking': 'Checking cache…',
        'brand.short': 'NAI Studio',
        'brand.desc': 'Edit prompts, switch style presets & upstream APIs, and generate NovelAI images',
        'header.tooltip': 'Open NovelAI Studio',
        'tabs.studio': 'Studio',
        'tabs.presets': 'Styles',
        'tabs.gallery': 'Gallery',
        'tabs.settings': 'APIs',
        'size.portrait': 'Portrait 832×1216',
        'size.landscape': 'Landscape 1216×832',
        'size.square': 'Square 1024×1024',
        'size.largeP': 'Large P 1024×1536',
        'size.largeL': 'Large L 1536×1024',
        'size.custom': 'Custom',
        'uc.heavy': 'Heavy',
        'uc.light': 'Light',
        'uc.furry': 'Furry Focus',
        'uc.human': 'Human Focus',
        'uc.none': 'None',
        'card.preparing': 'Preparing NovelAI draft…',
        'card.running': 'Running NovelAI request…',
        'card.openSidebar': 'Open in sidebar',
        'card.openFullStudio': 'Full studio',
        'card.draftReady': 'Draft ready',
        'card.inlineLoading': 'Loading image card…',
        'card.inlineUnavailable': 'Unable to load this image card. The draft may have been deleted.',
        'card.inlineRetry': 'Retry',
        'card.generatedCount': 'Generated',
        'card.expand': 'Expand',
        'card.collapse': 'Collapse',
        'card.defaultTitle': 'NovelAI Image Draft',
        'card.styleLabel': 'Style preset',
        'card.manageStyles': 'Manage',
        'card.applyStyle': 'Apply style',
        'card.showStylePrompt': 'Show tags',
        'card.endpointLabel': 'Upstream API',
        'card.promptLabel': 'Positive prompt',
        'card.promptSub': 'Scene / Subject / Lighting',
        'card.promptPlaceholder': 'Enter scene, composition, lighting, subject tags… (Ctrl+Enter to generate)',
        'card.negLabel': 'Negative prompt (UC)',
        'card.negPlaceholder': 'Undesired content tags…',
        'card.charsTitle': 'Multi-character prompts',
        'card.addChar': 'Add character',
        'card.charLabel': 'Character',
        'card.charPosPlaceholder': 'Character positive tags (appearance, outfit, pose, expression…)',
        'card.charNegPlaceholder': 'Character-specific negative tags (optional)',
        'card.posLeft': 'L',
        'card.posCenter': 'C',
        'card.posRight': 'R',
        'card.remove': 'Remove',
        'card.paramsToggle': 'Parameters',
        'card.finalPreview': 'Merged prompt',
        'card.model': 'Model',
        'card.resolution': 'Resolution preset',
        'card.modelAndSize': 'Model & Resolution',
        'card.swapSize': 'Swap W/H',
        'card.customModel': 'Custom model ID…',
        'card.customModelPlaceholder': 'Enter model ID (e.g. nai-diffusion-5-full)',
        'card.v5MediumHint': 'V5 Medium effort: fixed 14 steps · Euler Ancestral · CFG Rescale=0 · fixed Heavy UC (custom negative prompts ignored; use -3::tag:: instead; switching back restores your settings)',
        'card.v5MediumNegIgnored': 'Ignored in V5 Medium (restored when switching back)',
        'card.width': 'Width',
        'card.height': 'Height',
        'card.steps': 'Steps',
        'card.scale': 'Guidance (CFG)',
        'card.cfgRescale': 'CFG Rescale',
        'card.sampler': 'Sampler',
        'card.noise': 'Noise schedule',
        'card.seed': 'Seed',
        'card.seedHint': '0 = random',
        'card.randomSeed': 'Random',
        'card.ucPreset': 'UC Preset',
        'card.qualityToggle': 'Quality Tags',
        'card.varietyPlus': 'Variety+',
        'card.useCoords': 'Character coords',
        'card.generate': 'Generate',
        'card.generateQueueHint': 'Generate (you can switch styles or edit prompts and click again while waiting)',
        'card.generateBatch': 'Generate batch',
        'card.batchCount': 'Image count',
        'card.concurrency': 'Concurrency',
        'card.imageUnit': 'images',
        'card.queue': 'Generation tasks and images',
        'card.batchStopped': 'Remaining tasks stopped; check upstream tasks before retrying',
        'card.task.queued': 'Queued',
        'card.task.running': 'Running',
        'card.task.error': 'Failed',
        'card.task.cancelled': 'Cancelled',
        'card.generating': 'Generating',
        'card.generatingSub': 'Rendering via selected upstream endpoint…',
        'card.canvasEmptyTitle': 'Live Canvas',
        'card.canvasEmptySub': 'Tune prompts, style presets, and parameters on the left, then click Generate to preview here.',
        'card.cancel': 'Cancel',
        'card.cancelled': 'Generation cancelled.',
        'card.saveDraft': 'Save',
        'card.saved': 'Saved',
        'card.regenerate': 'Reroll',
        'card.lockSeed': 'Lock seed',
        'card.setStyleCover': 'Set style cover',
        'card.coverUpdated': 'Cover set',
        'card.download': 'Download',
        'card.zoomImage': 'View full-size image',
        'card.noTokenOfficial': 'No API token configured for the official endpoint',
        'card.noTokenCustom': 'No API token saved for this custom endpoint (configure if required)',
        'card.goSettings': 'Configure',
        'card.charsCount': 'chars',
        'card.stylePrefix': 'Prefix',
        'card.styleSuffix': 'Suffix',
        'card.styleNeg': 'Neg',
        'card.stylePosShort': 'Pos',
        'card.styleNegShort': 'Neg',
        'card.selectStyle': 'Choose style preset',
        'card.noExtraStyle': 'Raw prompt mode — no fixed style tags appended.',
        'card.newBlank': 'Clear',
        'card.recentDrafts': 'Recent drafts…',
        'card.unnamedDraft': 'Untitled draft',
        'card.privacyBlur': 'Privacy blur',
        'presets.title': 'Style Presets',
        'presets.subtitle': 'Reusable fixed positive/negative tags and optional parameter overrides',
        'presets.add': 'New style',
        'presets.export': 'Export',
        'presets.import': 'Import',
        'presets.setDefault': 'Set default',
        'presets.isDefault': 'Default',
        'presets.edit': 'Edit',
        'presets.duplicate': 'Clone',
        'presets.delete': 'Delete',
        'presets.confirmDelete': 'Confirm?',
        'presets.name': 'Style name',
        'presets.nameRequired': 'Please enter a style name',
        'presets.saved': 'Style preset saved',
        'presets.imported': 'Imported presets',
        'presets.desc': 'Description',
        'presets.prefix': 'Fixed positive prefix (prepended before scene prompt)',
        'presets.suffix': 'Fixed positive suffix (appended after scene prompt)',
        'presets.neg': 'Fixed negative suffix (optional)',
        'presets.overrides': 'Optional parameter overrides (leave blank to keep current)',
        'presets.inheritModel': 'Keep current model (no override)',
        'presets.save': 'Save style',
        'presets.cancel': 'Cancel',
        'presets.useNow': 'Apply',
        'presets.cover': 'Style preview cover',
        'presets.uploadCover': 'Upload cover',
        'presets.changeCover': 'Change',
        'presets.clearCover': 'Clear',
        'presets.pickGallery': 'Pick from gallery',
        'presets.noCover': 'Add cover',
        'presets.dragHint': 'Drag card to reorder styles',
        'presets.reordered': 'Style order saved',
        'gallery.title': 'Local Gallery',
        'gallery.refresh': 'Refresh',
        'gallery.refreshing': 'Refreshing…',
        'gallery.empty': 'No generated images yet. Ask the assistant to draw or generate from Studio.',
        'gallery.loadToStudio': 'Remix',
        'gallery.delete': 'Delete',
        'gallery.confirmDelete': 'Confirm?',
        'gallery.copyPrompt': 'Copy',
        'gallery.copied': 'Copied',
        'settings.endpointsTitle': 'Upstream API Endpoints',
        'settings.endpointsSub': 'Switch between official NovelAI and third-party compatible relays; tokens stay in local credentials',
        'settings.addEndpoint': 'Add 3rd-party API',
        'settings.activeBadge': 'Active',
        'settings.useEndpoint': 'Use',
        'settings.test': 'Test',
        'settings.testing': 'Testing…',
        'settings.tokenConfigured': 'Token saved',
        'settings.tokenMissing': 'No token',
        'settings.epName': 'Endpoint name',
        'settings.epNamePlaceholder': 'e.g. Custom NAI Relay / Proxy',
        'settings.epDesc': 'Notes',
        'settings.epGenUrl': 'Generate API URL (e.g. https://proxy.example.com/ai/generate-image)',
        'settings.epAccUrl': 'Account / Anlas URL (optional)',
        'settings.epAuthHeader': 'Auth header',
        'settings.epAuthPrefix': 'Auth prefix',
        'settings.epProxy': 'HTTP/HTTPS proxy (optional, e.g. http://127.0.0.1:7890)',
        'settings.epExtraHeaders': 'Extra headers JSON (optional)',
        'settings.epHeadersError': 'Extra headers must be a valid JSON object',
        'settings.epToken': 'API Token / Key (stored in local credentials)',
        'settings.epTokenPlaceholder': 'Enter new token (leave empty to keep existing)',
        'settings.epTokenSavedPlaceholder': 'Saved — leave empty to keep existing',
        'settings.saveToken': 'Save token',
        'settings.clearToken': 'Clear',
        'settings.tokenSaved': 'Token saved to local credentials store',
        'settings.tokenCleared': 'Token cleared',
        'settings.saveEndpoint': 'Save endpoint',
        'settings.endpointSaved': 'Upstream endpoint saved',
        'settings.generalTitle': 'Default Output & Parameters',
        'settings.outputDir': 'Custom output folder (blank = workspace novelai-outputs/)',
        'settings.saveGeneral': 'Save defaults',
        'settings.generalSaved': 'Defaults saved',
        'common.close': 'Close',
        'common.lightboxLabel': 'Full-size image preview',
        'common.prev': 'Previous',
        'common.next': 'Next',
        'common.zoomIn': 'Zoom in',
        'common.zoomOut': 'Zoom out',
        'common.zoomReset': 'Reset zoom',
        'common.showPrompts': 'Prompts & Info',
        'common.hidePrompts': 'Hide Info',
        'common.delete': 'Delete',
        'common.confirmDelete': 'Confirm?',
        'common.stylePreset': 'Style preset',
        'common.noStylePreset': 'None (raw)',
        'common.positivePrompt': 'Positive prompt (Scene / Subject)',
        'common.finalPositive': 'Merged positive prompt',
        'common.negativePrompt': 'Negative prompt (UC)',
        'common.finalNegative': 'Merged negative prompt',
        'common.characters': 'Character prompts',
        'common.copy': 'Copy',
        'common.copied': 'Copied',
        'common.copyImage': 'Copy image',
        'common.copyingImage': 'Copying…',
        'common.copyImageFailed': 'Could not copy image',
        'common.copyImageUnsupported': 'Image copying is unavailable here. Use Download to save the image',
        'common.empty': '(empty)',
        'gallery.search': 'Search prompts / title / seed…',
        'gallery.allStyles': 'All styles',
        'gallery.star': 'Favorite',
        'gallery.unstar': 'Unfavorite',
        'gallery.starOnly': '★ Favorites only',
        'gallery.sessionOnly': 'Current session only',
        'gallery.noSession': 'No current session detected',
        'gallery.openFolder': 'Open folder',
        'gallery.revealFile': 'Locate',
        'gallery.revealFileTip': 'Reveal this image in its folder',
        'gallery.deleteFile': 'Also delete local files',
        'gallery.clean': 'Clean unfavorited',
        'gallery.cleanConfirm': 'Confirm removing unfavorited images',
        'gallery.more': 'Load more (remaining',
        'gallery.remainingUnit': 'images)',
        'gallery.noMatches': 'No matching images',
        'refs.title': 'References & Img2Img',
        'refs.precise': 'Character / style references',
        'refs.img2img': 'Img2Img source',
        'refs.upload': 'Upload image',
        'refs.pick': 'Pick from gallery',
        'refs.asImg2img': 'Img2Img',
        'refs.asPrecise': 'Reference',
        'refs.character': 'Character appearance',
        'refs.character&style': 'Character + style',
        'refs.style': 'Style only',
        'refs.costume': 'Costume (V5)',
        'refs.sameOutfit': 'Keep the same outfit',
        'refs.enabled': 'Enabled',
        'refs.strength': 'Strength',
        'refs.fidelity': 'Fidelity',
        'refs.redrawStrength': 'Redraw strength',
        'refs.noise': 'Noise',
        'refs.matchAspect': 'Match source aspect ratio',
        'refs.mediumHint': 'V5 Medium does not support precise references. This generation switches to V5 Full normal effort (+5 Anlas per reference).',
        'refs.missing': 'Reference image is not saved. Please upload it again.',
        'coords.title': '2D character positioning',
        'coords.openBoard': 'Position board',
        'coords.reset': 'Reset positions',
        'coords.tip': 'Enable coordinates for separated characters to reduce color bleed; disable for hugs or close interactions to avoid limb distortion.',
        'png.import': 'Import original image',
        'png.imported': 'Imported prompts and parameters from original image',
        'png.onlyPng': 'Please select an original PNG or WebP image',
      },
    };

    const STYLE_CSS = `
.nais-hl-wrap { position: relative; width: 100%; min-width: 0; border-radius: 9px; background: var(--dsw-alias-bg-base); }
.nais-hl-wrap .nais-hl-backdrop, .nais-hl-wrap .nais-hl-textarea {
  font-family: inherit; font-size: 14.5px; font-weight: 600; line-height: 1.55; padding: 7px 10px;
  border: 1px solid transparent; letter-spacing: normal; word-break: normal;
  font-kerning: none; font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0;
  white-space: pre-wrap; overflow-wrap: break-word;
  box-sizing: border-box; tab-size: 8; width: 100%; border-radius: 9px;
}
.nais-hl-backdrop { position: absolute; inset: 0; margin: 0; pointer-events: none; color: var(--dsw-alias-label-primary); overflow: hidden; }
.nais-hl-wrap .nais-hl-textarea { position: relative; display: block; background: transparent; color: transparent; caret-color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); overflow-x: hidden; overflow-y: auto; }
.nais-hl-textarea::placeholder { color: var(--dsw-alias-label-tertiary); font-weight: 400; }
.nais-input.nais-char-negative { font-size: 14px; font-weight: 600; }
.nais-char-negative::placeholder { font-weight: 400; }
.nais-hl-textarea::selection { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent); color: transparent; }
.nais-hl-weight { background: rgba(199,150,49,.13); }
.nais-hl-prefix { color: var(--dsw-alias-brand-primary); font-weight: inherit; }
.nais-hl-negative { background: rgba(215,92,116,.18); color: var(--dsw-alias-label-primary); }
.nais-hl-negative .nais-hl-prefix { color: var(--dsw-alias-state-error-primary); }
.nais-hl-warning { background: rgba(231,154,60,.2); text-decoration: underline dashed var(--dsw-alias-state-warning-primary, #cb8532); text-underline-offset: 2px; }
.nais-hl-curly { background: rgba(56,167,138,.16); }
.nais-hl-square { background: rgba(154,118,204,.15); }
.nais-coord-stage { position: relative; margin: 10px auto; border: 1px solid var(--dsw-alias-border-l2); border-radius: 9px; overflow: hidden; background: var(--dsw-alias-bg-base); touch-action: none; }
.nais-coord-grid { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(5,1fr); grid-template-rows: repeat(5,1fr); }
.nais-coord-cell { border: 0; border-right: 1px dashed var(--dsw-alias-border-l2); border-bottom: 1px dashed var(--dsw-alias-border-l2); padding: 2px; background: transparent; color: var(--dsw-alias-label-tertiary); font-size: 8px; text-align: left; }
.nais-coord-pin { position: absolute; transform: translate(-50%,-50%); border: 2px solid var(--dsw-alias-bg-base); border-radius: 20px; padding: 4px 7px; color: #fff; box-shadow: 0 1px 5px #0004; font-size: 11px; font-weight: 700; cursor: grab; touch-action: none; z-index: 1; }
.nais-coord-popover, .nais-folder-popover { position: absolute; top: calc(100% + 6px); right: 0; z-index: 80; width: 264px; box-sizing: border-box; padding: 11px 12px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l3); background: var(--dsw-alias-bg-layer-1); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28); }
.nais-folder-popover { width: 320px; max-width: 80vw; display: flex; flex-direction: column; gap: 6px; }
.nais-folder-popover .nais-btn { justify-content: space-between; text-align: left; overflow-wrap: anywhere; }
.nais-ref-card { display: flex; gap: 10px; padding: 9px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; }
.nais-ref-thumb { width: 64px; height: 82px; object-fit: contain; border-radius: 7px; background: var(--dsw-alias-bg-module-platform); flex-shrink: 0; }
.nais-ref-fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
.nais-ref-picker { display: grid; grid-template-columns: repeat(auto-fill,minmax(60px,1fr)); gap: 6px; max-height: 180px; overflow: auto; }
.nais-ref-picker img { width: 100%; height: 70px; object-fit: cover; }
.nais-star-overlay { position: absolute; right: 8px; top: 8px; z-index: 4; }
.nais-star[data-starred="true"] { color: var(--dsw-alias-state-warning-primary, #bd8828); background: var(--dsw-alias-bg-base); }
.nais-medium-card { display: flex; flex-direction: row; align-items: stretch; width: fit-content; max-width: min(100%, 780px); border: 1px solid var(--dsw-alias-border-l2); border-radius: 14px; overflow: hidden; background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-base)); }
.nais-medium-stage { position: relative; flex: 0 0 auto; min-width: 160px; max-width: min(56%, 400px); min-height: 150px; max-height: 256px; display: flex; align-items: center; justify-content: center; background-color: var(--dsw-alias-bg-module-platform); background-image: radial-gradient(var(--dsw-alias-border-l2) 1px, transparent 1px); background-size: 12px 12px; border-right: 1px solid var(--dsw-alias-border-l2); }
.nais-medium-stage .nais-img-btn { display: flex; align-items: center; justify-content: center; max-width: 100%; max-height: 256px; }
.nais-medium-stage img { display: block; width: auto; height: auto; max-width: 100%; max-height: 256px; object-fit: contain; border-radius: 0; }
.nais-medium-footer { flex: 1 1 240px; min-width: 220px; max-width: 360px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; padding: 12px 14px; box-sizing: border-box; }
.nais-medium-footer .nais-tail-title { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4; }
.nais-medium-counter { position: absolute; left: 8px; top: 8px; }
@media (max-width: 560px) {
  .nais-medium-card { flex-direction: column; width: 100%; }
  .nais-medium-stage { max-width: 100%; border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l2); }
  .nais-medium-footer { max-width: 100%; min-width: 0; }
}
.nais-gallery-preview { position: relative; }
.nais-refresh-spin { animation: nais-spin .8s linear infinite; }

@keyframes nais-spin {
  to { transform: rotate(360deg); }
}
@keyframes nais-pulse {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
}

/* --- Compact Tool Row (inside folded process block) & Turn-Tail Action Card (below reply) --- */
.nais-tool-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  line-height: 22px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
}
.nais-tool-row-title {
  color: var(--dsw-alias-label-secondary);
  font-weight: 500;
  flex: none;
}
.nais-tool-row-dot {
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: var(--dsw-alias-label-caption);
  flex: none;
}
.nais-tool-row-summary {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-tool-row-err {
  color: var(--dsw-alias-state-error-primary);
}
.nais-tail-wrap {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.nais-tail-wrap.nais-inline {
  margin: 0;
}
.nais-tail-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-card-fill);
  padding: 9px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  transition: border-color 0.14s, background 0.14s;
}
.nais-tail-card:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-card-fill-hover);
}
.nais-tail-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1 1 200px;
}
.nais-tail-thumb {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-document-preview);
  overflow: hidden;
  padding: 0;
  flex: none;
  cursor: zoom-in;
  display: block;
}
.nais-tail-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.nais-tail-icon-tile {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, var(--dsw-alias-bg-base));
  border: 1px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-state-business-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.nais-tail-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.nais-tail-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-tail-sub {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.nais-tail-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.nais-tail-thumb:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}

/* --- Inline Card Shell --- */
.nais-card {
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  margin: 8px 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.45;
  box-shadow: 0 2px 10px color-mix(in srgb, var(--dsw-alias-border-l4) 30%, transparent);
}
.nais-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--dsw-alias-state-business-primary) 5%, var(--dsw-alias-card-fill)),
    var(--dsw-alias-card-fill)
  );
  border-bottom: 1px solid var(--dsw-alias-border-l2);
  flex-wrap: wrap;
}
.nais-card-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 160px;
}
.nais-brand-dot {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 13%, transparent);
  color: var(--dsw-alias-state-business-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.nais-card-title {
  font-weight: 600;
  font-size: 13.5px;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.nais-body {
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* --- Sidebar Shell & Container-Responsive Layout --- */
.nais-sidebar-root {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  container-type: inline-size;
  container-name: nais-sidebar;
}
html[data-platform="darwin"] .nais-sidebar-root[data-main="true"] {
  padding-top: var(--dsh-frame-top-clearance, 0px);
  box-sizing: border-box;
}
.nais-sidebar-top {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  flex-wrap: wrap;
}
.nais-sidebar-top > .nais-row { margin-left: auto; }
.nais-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-module-platform);
  border: 1px solid var(--dsw-alias-border-l1);
  max-width: 100%;
  overflow-x: auto;
}
.nais-nav-tab {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 500;
  padding: 5px 10px;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: background 0.14s, color 0.14s, box-shadow 0.14s;
}
.nais-nav-tab:hover {
  color: var(--dsw-alias-label-primary);
}
.nais-nav-tab[data-active="true"] {
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  box-shadow: 0 1px 3px color-mix(in srgb, var(--dsw-alias-border-l4) 45%, transparent);
}
.nais-tab-count {
  font-size: 10.5px;
  font-weight: 600;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-tertiary);
}
.nais-nav-tab[data-active="true"] .nais-tab-count {
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
}
.nais-sidebar-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Studio 2-column adaptive workbench in wide/fullscreen sidebar */
.nais-studio-layout {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}
.nais-studio-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.nais-studio-canvas-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
@container nais-sidebar (min-width: 720px) {
  .nais-studio-layout[data-mode="sidebar"] {
    display: grid;
    grid-template-columns: minmax(340px, 460px) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .nais-studio-layout[data-mode="sidebar"] .nais-studio-canvas-col {
    position: sticky;
    top: 0;
  }
  .nais-studio-layout[data-mode="sidebar"] .nais-preview-stage {
    min-height: min(72vh, 660px);
  }
  .nais-studio-layout[data-mode="sidebar"] .nais-preview-img {
    max-height: calc(100vh - 180px);
  }
}
@container nais-sidebar (min-width: 1120px) {
  .nais-studio-layout[data-mode="sidebar"] {
    grid-template-columns: minmax(400px, 500px) minmax(0, 1fr);
    gap: 20px;
  }
}

/* Single-row model + resolution selector */
.nais-model-res-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
}
.nais-model-res-row > * {
  min-width: 0;
}
.nais-model-res-row .nais-select-inline {
  max-width: none;
  flex: 1 1 0;
}
@container nais-sidebar (max-width: 390px) {
  .nais-model-res-row {
    flex-wrap: wrap;
  }
}

/* --- Style Preset Grid & Editor --- */
.nais-presets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(205px, 1fr));
  gap: 11px;
  align-items: stretch;
}
.nais-preset-v2-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-card-fill);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 0.14s, transform 0.14s;
}
.nais-preset-v2-card[data-active="true"] {
  border-color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-tertiary) 22%, var(--dsw-alias-card-fill));
}
.nais-preset-v2-card:hover {
  border-color: var(--dsw-alias-border-l4);
  transform: translateY(-1px);
}
.nais-preset-v2-card[draggable="true"] {
  cursor: grab;
}
.nais-preset-v2-card[data-dragging="true"] {
  opacity: 0.45;
  transform: scale(0.98);
  cursor: grabbing;
}
.nais-preset-v2-card[data-drag-over="true"] {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary) 35%, transparent);
}
.nais-preset-drag-grip {
  flex: none;
  display: inline-flex;
  align-items: center;
  color: var(--dsw-alias-label-tertiary);
  opacity: 0.55;
  transition: opacity 0.14s, color 0.14s;
  user-select: none;
}
.nais-preset-v2-card:hover .nais-preset-drag-grip {
  opacity: 1;
  color: var(--dsw-alias-label-secondary);
}
.nais-preset-hero {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  flex: none;
  box-sizing: border-box;
  background: var(--dsw-alias-bg-document-preview);
  overflow: hidden;
  border-bottom: 1px solid var(--dsw-alias-border-l2);
}
.nais-preset-hero > .nais-preset-cover-btn,
.nais-preset-hero > .nais-preset-cover-empty,
.nais-preset-hero-placeholder {
  position: absolute;
  inset: 0;
}
.nais-preset-hero-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 100%;
  padding: 0 12px;
  text-align: center;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  background: radial-gradient(var(--dsw-alias-border-l2) 1px, transparent 1px) 0 0 / 12px 12px var(--dsw-alias-bg-module-platform);
}
.nais-preset-hero .nais-preset-hero-change {
  position: absolute;
  top: 7px;
  right: 7px;
  z-index: 2;
  padding: 2px 7px;
  border-radius: 999px;
  opacity: 0;
  transition: opacity 0.15s;
}
.nais-preset-hero:hover .nais-preset-hero-change,
.nais-preset-hero-change:focus-visible { opacity: 1; }
@media (hover: none) {
  .nais-preset-hero .nais-preset-hero-change { opacity: 1; }
}
.nais-preset-hero-badge {
  position: absolute;
  top: 7px;
  left: 7px;
  z-index: 2;
  box-shadow: 0 2px 8px rgba(0,0,0,0.18);
  pointer-events: none;
}
.nais-preset-body {
  padding: 9px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 auto;
  justify-content: space-between;
}
.nais-preset-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.nais-preset-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.nais-preset-title-row strong {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}
.nais-preset-title-row .nais-btn {
  flex: none;
  padding: 3px 9px;
  font-size: 11.5px;
}
.nais-preset-snippets {
  background: var(--dsw-alias-markdown-code-block);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}
.nais-preset-snippets > div {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-preset-snippets .nais-style-tag-label {
  padding: 0 4px;
  margin-right: 4px;
}
.nais-preset-actions {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
  padding-top: 2px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.nais-preset-actions .nais-btn {
  padding: 2px 6px;
  font-size: 11px;
}
.nais-preset-card-row {
  display: flex;
  align-items: stretch;
  gap: 12px;
}
.nais-preset-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.nais-preset-cover-col {
  flex: none;
  width: 96px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
}
.nais-preset-cover-btn,
.nais-preset-cover-empty {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
  box-sizing: border-box;
}
.nais-preset-cover-btn {
  background: var(--dsw-alias-bg-document-preview);
  overflow: hidden;
  padding: 0;
  cursor: zoom-in;
  display: block;
}
.nais-preset-cover-btn img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.nais-preset-cover-empty {
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 11px;
  padding: 6px;
  text-align: center;
  transition: border-color 0.14s, color 0.14s, background 0.14s;
}
.nais-preset-card-row .nais-preset-cover-empty,
.nais-preset-card-row .nais-preset-cover-btn {
  width: 96px;
  height: 128px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l2);
}
.nais-preset-card-row .nais-preset-cover-btn {
  transition: border-color 0.14s, transform 0.14s;
}
.nais-preset-card-row .nais-preset-cover-btn:hover {
  border-color: var(--dsw-alias-state-business-primary);
  transform: translateY(-1px);
}
.nais-preset-card-row .nais-preset-cover-empty {
  border: 1px dashed var(--dsw-alias-border-l3);
}
.nais-preset-cover-empty:hover {
  border-color: var(--dsw-alias-state-business-primary);
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-tertiary) 45%, var(--dsw-alias-bg-base));
}
.nais-preset-cover-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.nais-preset-cover-btn:focus-visible,
.nais-preset-cover-empty:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.nais-preset-hero > .nais-preset-cover-btn:focus-visible,
.nais-preset-hero > .nais-preset-cover-empty:focus-visible {
  outline-offset: -2px;
}
.nais-cover-picker-row {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 2px 0;
}

/* --- Grouped Surface Panels --- */
.nais-panel {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 11px;
  background: var(--dsw-alias-card-fill);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.nais-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.nais-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.nais-row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.nais-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.nais-sublabel {
  font-size: 11px;
  font-weight: 400;
  color: var(--dsw-alias-label-tertiary);
}
.nais-muted {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
}
.nais-page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 2px;
}
.nais-page-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

/* --- Style & Size Pills --- */
.nais-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.nais-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 12px;
  line-height: 1.35;
  cursor: pointer;
  transition: background 0.14s, border-color 0.14s, color 0.14s, transform 0.1s;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-pill:hover {
  background: var(--dsw-alias-interactive-bg-hover-solid);
  border-color: var(--dsw-alias-border-l4);
  color: var(--dsw-alias-label-primary);
}
.nais-pill[data-active="true"] {
  background: var(--dsw-alias-state-business-tertiary);
  border-color: var(--dsw-alias-state-business-primary);
  color: var(--dsw-alias-state-business-primary);
  font-weight: 600;
}
.nais-pill-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

/* --- Style Preset Visual Popover Picker --- */
.nais-style-picker {
  position: relative;
}
.nais-style-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px 6px 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  text-align: left;
  cursor: pointer;
  transition: background 0.14s, border-color 0.14s, opacity 0.14s;
}
.nais-style-trigger:hover,
.nais-style-trigger[data-open="true"] {
  background: var(--dsw-alias-interactive-bg-hover-solid);
  border-color: var(--dsw-alias-border-l4);
}
.nais-style-trigger[data-open="true"] {
  border-color: var(--dsw-alias-state-business-primary);
}
.nais-style-trigger[data-paused="true"] {
  opacity: 0.72;
}
.nais-style-trigger:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.nais-style-trigger-thumb {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 7px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-tertiary);
}
.nais-style-trigger-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.nais-style-trigger-meta {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.nais-style-trigger-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-style-trigger-desc {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nais-style-trigger-caret {
  flex: none;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  padding: 0 2px;
}
.nais-style-popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 85;
  max-height: min(400px, 58vh);
  overflow-y: auto;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
}
.nais-style-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 8px;
}
.nais-style-option {
  position: relative;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  background: var(--dsw-alias-card-fill);
  overflow: hidden;
  transition: border-color 0.14s, transform 0.12s, box-shadow 0.14s;
}
.nais-style-option:hover {
  border-color: var(--dsw-alias-border-l4);
  transform: translateY(-1px);
}
.nais-style-option[data-active="true"] {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-business-primary) 35%, transparent);
}
.nais-style-option-btn {
  width: 100%;
  border: none;
  background: transparent;
  padding: 0;
  margin: 0;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  text-align: left;
  color: inherit;
}
.nais-style-option-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.nais-style-option-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  background: var(--dsw-alias-bg-base);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-tertiary);
}
.nais-style-option-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.nais-style-option-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--dsw-alias-label-tertiary);
  background: linear-gradient(145deg, var(--dsw-alias-bg-base), var(--dsw-alias-card-fill));
}
.nais-style-option-check {
  position: absolute;
  top: 5px;
  left: 5px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  pointer-events: none;
}
.nais-style-option-name {
  padding: 6px 7px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.nais-style-option[data-active="true"] .nais-style-option-name {
  color: var(--dsw-alias-state-business-primary);
}
.nais-style-option-zoom {
  position: absolute;
  top: 5px;
  right: 5px;
  z-index: 2;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l3) 80%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 86%, transparent);
  color: var(--dsw-alias-label-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  backdrop-filter: blur(4px);
  transition: opacity 0.14s, background 0.14s, border-color 0.14s;
}
.nais-style-option:hover .nais-style-option-zoom,
.nais-style-option-zoom:focus-visible {
  opacity: 1;
}
.nais-style-option-zoom:hover {
  background: var(--dsw-alias-bg-layer-1);
  border-color: var(--dsw-alias-state-business-primary);
  color: var(--dsw-alias-state-business-primary);
}
.nais-style-option-zoom:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
@media (hover: none) {
  .nais-style-option .nais-style-option-zoom { opacity: 1; }
}
.nais-aspect-icon {
  display: inline-block;
  border: 1.5px solid currentColor;
  border-radius: 2px;
  opacity: 0.78;
  flex: none;
}
.nais-style-preview {
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-markdown-code-block);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  word-break: break-word;
  max-height: 120px;
  overflow-y: auto;
}
.nais-style-tag-label {
  display: inline-block;
  font-size: 10px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-secondary);
  margin-right: 6px;
}

/* --- Custom Switch Control --- */
.nais-switch-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  user-select: none;
}
.nais-switch-wrap[data-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
}
.nais-switch {
  position: relative;
  width: 28px;
  height: 16px;
  border-radius: 999px;
  border: 0;
  padding: 0;
  background: var(--dsw-alias-border-l4);
  cursor: pointer;
  transition: background 0.16s ease;
  flex: none;
}
.nais-switch[aria-checked="true"] {
  background: var(--dsw-alias-state-business-primary);
}
.nais-switch:disabled {
  cursor: not-allowed;
}
.nais-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dsw-alias-switch-thumb);
  transition: transform 0.16s ease;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.22);
}
.nais-switch[aria-checked="true"] .nais-switch-thumb {
  transform: translateX(12px);
}

/* --- Inputs, Textareas, Selects, Sliders --- */
.nais-textarea, .nais-input, .nais-select {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.5;
  padding: 7px 10px;
  transition: border-color 0.14s, box-shadow 0.14s;
}
.nais-textarea {
  resize: vertical;
  min-height: 78px;
}
.nais-textarea.nais-compact {
  min-height: 48px;
}
.nais-textarea:hover:not(:disabled),
.nais-input:hover:not(:disabled),
.nais-select:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l4);
}
.nais-textarea:focus, .nais-input:focus, .nais-select:focus {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, transparent);
}
.nais-textarea:disabled, .nais-input:disabled, .nais-select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.nais-textarea:focus-visible,
.nais-input:focus-visible,
.nais-select:focus-visible,
.nais-btn:focus-visible,
.nais-pill:focus-visible,
.nais-nav-tab:focus-visible,
.nais-header-btn:focus-visible,
.nais-details-btn:focus-visible,
.nais-thumb:focus-visible,
.nais-img-btn:focus-visible,
.nais-switch:focus-visible,
.nais-range:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.nais-select-inline {
  width: auto;
  max-width: 215px;
  padding: 4px 9px;
  font-size: 12px;
  height: 29px;
}
.nais-range {
  width: 100%;
  accent-color: var(--dsw-alias-state-business-primary);
  cursor: pointer;
  height: 4px;
  margin: 4px 0 2px;
}
.nais-range:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.nais-slider-card {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-base);
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.nais-val-input {
  width: 48px;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: 5px;
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: right;
  padding: 1px 5px;
  transition: border-color 0.12s, background 0.12s;
}
.nais-val-input:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l3);
}
.nais-val-input:focus {
  background: var(--dsw-alias-bg-base);
  border-color: var(--dsw-alias-state-business-primary);
}
.nais-val-input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* --- Buttons --- */
.nais-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 9px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 500;
  padding: 6px 11px;
  cursor: pointer;
  line-height: 1.3;
  transition: background 0.14s, border-color 0.14s, opacity 0.14s, transform 0.08s;
  white-space: nowrap;
}
.nais-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover-solid);
  border-color: var(--dsw-alias-border-l4);
}
.nais-btn:active:not(:disabled) {
  transform: scale(0.985);
}
.nais-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.nais-btn-primary {
  background: var(--dsw-alias-button-info-fill);
  border-color: transparent;
  color: var(--dsw-alias-label-on-color);
  font-weight: 600;
  padding: 7px 16px;
  box-shadow: 0 2px 8px color-mix(in srgb, var(--dsw-alias-button-info-fill) 32%, transparent);
}
.nais-btn-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-info-hover);
  border-color: transparent;
}
.nais-btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--dsw-alias-label-secondary);
  padding: 4px 7px;
}
.nais-btn-ghost:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  border-color: transparent;
  color: var(--dsw-alias-label-primary);
}
.nais-btn-danger {
  color: var(--dsw-alias-state-error-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
}
.nais-btn-danger:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover-danger);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, transparent);
}
.nais-btn-sm {
  font-size: 11.5px;
  padding: 4px 8px;
  border-radius: 7px;
}
.nais-icon-btn {
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 7px;
}

/* --- Character Cards --- */
.nais-char-box {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  padding: 9px 10px;
  background: var(--dsw-alias-bg-base);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.nais-char-badge {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

/* --- Grids & Banners --- */
.nais-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
  gap: 8px;
}
.nais-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.nais-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.nais-error {
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
  background: var(--dsw-alias-interactive-bg-hover-danger);
  color: var(--dsw-alias-state-error-primary);
  border-radius: 9px;
  padding: 8px 11px;
  font-size: 12px;
  word-break: break-word;
}
.nais-warn {
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent);
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-label);
  border-radius: 9px;
  padding: 8px 11px;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.nais-info-strip {
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 24%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-tertiary) 65%, transparent);
  color: var(--dsw-alias-label-secondary);
  border-radius: 9px;
  padding: 7px 10px;
  font-size: 11.5px;
  line-height: 1.45;
}
.nais-success {
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent);
  background: var(--dsw-alias-state-success-tertiary);
  color: var(--dsw-alias-state-success-primary);
  border-radius: 9px;
  padding: 8px 11px;
  font-size: 12px;
}

/* --- Sticky Action Footer --- */
.nais-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 92%, transparent);
  backdrop-filter: blur(8px);
}
.nais-action-bar[data-sticky="true"] {
  position: sticky;
  bottom: 0;
  z-index: 4;
  box-shadow: 0 -4px 14px color-mix(in srgb, var(--dsw-alias-border-l4) 24%, transparent);
}

.nais-queue-strip { padding: 10px; border-top: 1px solid var(--dsw-alias-border-l2); }
.nais-task-thumb { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-module-platform); }
.nais-task-thumb small { font-size: 9px; }
.nais-task-thumb .nais-spinner { width: 16px; height: 16px; border-width: 2px; }
.nais-task-error { color: var(--dsw-alias-state-error-primary); }
.nais-task-cancelled { opacity: 0.6; }
.nais-task-preview { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 30px 20px; color: var(--dsw-alias-label-secondary); text-align: center; }

/* --- Preview Canvas & Filmstrip --- */
.nais-canvas-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-card-fill);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.nais-preview-stage {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 220px;
  background-color: var(--dsw-alias-bg-document-preview);
  background-image:
    radial-gradient(color-mix(in srgb, var(--dsw-alias-border-l4) 50%, transparent) 1px, transparent 1px);
  background-size: 14px 14px;
  padding: 10px;
  overflow: hidden;
}
.nais-stage-nav {
  position: absolute;
  top: 0;
  bottom: 0;
  width: clamp(22px, 11%, 65px);
  z-index: 3;
  border: 0;
  border-radius: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
  transition: background 0.16s;
}
.nais-stage-nav-prev { left: 0; }
.nais-stage-nav-next { right: 0; }
.nais-stage-nav-prev:hover { background: linear-gradient(90deg, rgba(0, 0, 0, 0.10), transparent); }
.nais-stage-nav-next:hover { background: linear-gradient(270deg, rgba(0, 0, 0, 0.10), transparent); }
.nais-stage-nav:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.nais-canvas-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  padding: 36px 20px;
  color: var(--dsw-alias-label-tertiary);
}
.nais-canvas-empty-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--dsw-alias-bg-base);
  border: 1px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-state-business-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.nais-spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2.5px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-state-business-primary);
  animation: nais-spin 0.8s linear infinite;
}
.nais-generating-overlay {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 76%, transparent);
  backdrop-filter: blur(4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  text-align: center;
  z-index: 2;
}
.nais-img-btn {
  border: 0;
  background: transparent;
  padding: 0;
  margin: 0;
  cursor: zoom-in;
  display: block;
  max-width: 100%;
  border-radius: 8px;
}
.nais-preview-img {
  max-width: 100%;
  max-height: 480px;
  object-fit: contain;
  border-radius: 8px;
  display: block;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.16);
}
.nais-canvas-footer {
  padding: 9px 11px;
  border-top: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.nais-thumbs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.nais-thumb {
  width: 52px;
  height: 52px;
  flex: none;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid transparent;
  padding: 0;
  background: var(--dsw-alias-bg-base);
  cursor: pointer;
  transition: border-color 0.12s, transform 0.1s;
}
.nais-thumb:hover {
  transform: translateY(-1px);
}
.nais-thumb[data-active="true"] {
  border-color: var(--dsw-alias-state-business-primary);
}
.nais-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* --- Item Cards (Presets / Endpoints) --- */
.nais-item-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-card-fill);
  padding: 11px 13px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 0.14s, background 0.14s;
}
.nais-item-card[data-active="true"] {
  border-color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-tertiary) 28%, var(--dsw-alias-card-fill));
}
.nais-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-secondary);
}
.nais-badge-ok {
  background: var(--dsw-alias-state-success-tertiary);
  color: var(--dsw-alias-state-success-primary);
}
.nais-badge-accent {
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
}
.nais-badge-warn {
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-label);
}
.nais-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

/* --- Gallery Grid --- */
.nais-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 10px;
}
.nais-gallery-card {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 11px;
  background: var(--dsw-alias-card-fill);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: border-color 0.14s, transform 0.14s;
}
.nais-gallery-card:hover {
  border-color: var(--dsw-alias-border-l4);
  transform: translateY(-1px);
}
.nais-gallery-img-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 5;
  background: var(--dsw-alias-bg-document-preview);
  overflow: hidden;
  border-radius: 0;
}
.nais-gallery-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: filter 0.18s ease, transform 0.24s ease;
}
.nais-gallery-card:hover .nais-gallery-img-wrap img {
  transform: scale(1.03);
}
.nais-gallery-meta {
  padding: 8px 9px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

/* --- Lightbox --- */
.nais-lightbox {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: var(--dsw-alias-bg-mask-photo);
  backdrop-filter: blur(6px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 18px 20px;
  gap: 12px;
  user-select: none;
  overflow: hidden;
}
.nais-lightbox-main {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: 14px;
  overflow: hidden;
}
.nais-lightbox-stage {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.nais-lightbox-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
  transform-origin: center center;
  transition: transform 0.08s ease-out, filter 0.18s ease;
  will-change: transform;
  -webkit-user-drag: none;
}
.nais-lightbox-img[data-dragging="true"] {
  transition: none;
}
.nais-lightbox-nav {
  position: absolute;
  top: 0;
  bottom: 0;
  width: clamp(36px, 12%, 130px);
  z-index: 10;
  border: 0;
  border-radius: 0;
  padding: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0);
  display: flex;
  align-items: center;
  cursor: pointer;
  transition: background 0.16s, color 0.16s;
}
.nais-lightbox-nav-prev { left: 0; justify-content: flex-start; padding-left: 10px; }
.nais-lightbox-nav-next { right: 0; justify-content: flex-end; padding-right: 10px; }
.nais-lightbox-nav:hover {
  color: rgba(255, 255, 255, 0.38);
}
.nais-lightbox-nav-prev:hover {
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.14), transparent);
}
.nais-lightbox-nav-next:hover {
  background: linear-gradient(270deg, rgba(0, 0, 0, 0.14), transparent);
}
.nais-lightbox-nav:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
  color: rgba(255, 255, 255, 0.55);
}
.nais-lightbox-info {
  flex: 0 0 340px;
  max-width: 38vw;
  min-height: 0;
  overflow-y: auto;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  user-select: text;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}
.nais-lightbox-prompt-box {
  background: var(--dsw-alias-markdown-code-block);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  padding: 8px 9px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 170px;
  overflow-y: auto;
}
.nais-lightbox-bar {
  position: relative;
  z-index: 12;
  color: var(--dsw-alias-label-on-color);
  background: color-mix(in srgb, var(--dsw-alias-hovercard-bg) 92%, transparent);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 12px;
  max-width: 96vw;
}
.nais-lightbox-style-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 28%, transparent);
  color: var(--dsw-alias-label-on-color);
  font-weight: 500;
}
.nais-lightbox-zoom-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}
.nais-lightbox-zbtn {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-on-color);
  font-size: 12px;
  font-weight: 600;
  min-width: 26px;
  height: 24px;
  padding: 0 7px;
  border-radius: 999px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.nais-lightbox-zbtn:hover {
  background: rgba(255, 255, 255, 0.14);
}
.nais-lightbox-counter {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
}
@media (max-width: 820px) {
  .nais-lightbox-main {
    flex-direction: column;
  }
  .nais-lightbox-info {
    flex: 0 0 auto;
    max-width: 100%;
    max-height: 36vh;
  }
}

/* --- Misc Controls --- */
.nais-header-btn {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: background 0.12s, color 0.12s;
}
.nais-header-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.nais-details-btn {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  padding: 2px 0;
  border-radius: 5px;
}
.nais-details-btn:hover {
  color: var(--dsw-alias-state-business-primary);
}
.nais-code-box {
  background: var(--dsw-alias-markdown-code-block);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  padding: 9px 10px;
  font-size: 11.5px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--dsw-alias-label-secondary);
  max-height: 180px;
  overflow-y: auto;
}

/* --- Privacy Blur --- */
.nais-preview-img, .nais-medium-stage img, .nais-preset-cover-btn img, .nais-style-option-thumb img {
  transition: filter 0.18s ease;
}
.nais-thumb img, .nais-tail-thumb img, .nais-ref-thumb, .nais-ref-picker img, .nais-style-trigger-thumb img {
  transition: filter 0.16s ease;
}
html[data-nais-privacy="true"] .nais-preview-stage .nais-preview-img,
[data-privacy="true"] .nais-preview-stage .nais-preview-img { filter: blur(24px); }
html[data-nais-privacy="true"] .nais-medium-stage img,
[data-privacy="true"] .nais-medium-stage img { filter: blur(22px); }
html[data-nais-privacy="true"] .nais-gallery-preview img,
[data-privacy="true"] .nais-gallery-preview img { filter: blur(20px); }
html[data-nais-privacy="true"] .nais-preset-cover-btn img,
[data-privacy="true"] .nais-preset-cover-btn img { filter: blur(20px); }
html[data-nais-privacy="true"] .nais-style-option-thumb img,
[data-privacy="true"] .nais-style-option-thumb img { filter: blur(18px); }
html[data-nais-privacy="true"] .nais-lightbox-stage .nais-lightbox-img,
[data-privacy="true"] .nais-lightbox-stage .nais-lightbox-img { filter: blur(28px); }
html[data-nais-privacy="true"] .nais-thumb img,
html[data-nais-privacy="true"] .nais-tail-thumb img,
html[data-nais-privacy="true"] .nais-ref-thumb,
html[data-nais-privacy="true"] .nais-ref-picker img,
html[data-nais-privacy="true"] .nais-style-trigger-thumb img,
[data-privacy="true"] .nais-thumb img,
[data-privacy="true"] .nais-tail-thumb img,
[data-privacy="true"] .nais-ref-thumb,
[data-privacy="true"] .nais-ref-picker img,
[data-privacy="true"] .nais-style-trigger-thumb img { filter: blur(10px); }

/* Touch-only devices can emulate sticky :hover on tap; keep the blur in that case. */
@media (hover: hover) {
  html[data-nais-privacy="true"] .nais-preview-stage:hover .nais-preview-img,
  html[data-nais-privacy="true"] .nais-medium-stage:hover img,
  html[data-nais-privacy="true"] .nais-gallery-preview:hover img,
  html[data-nais-privacy="true"] .nais-preset-cover-btn:hover img,
  html[data-nais-privacy="true"] .nais-style-option:hover .nais-style-option-thumb img,
  html[data-nais-privacy="true"] .nais-lightbox-stage:hover .nais-lightbox-img,
  html[data-nais-privacy="true"] .nais-thumb:hover img,
  html[data-nais-privacy="true"] .nais-tail-thumb:hover img,
  html[data-nais-privacy="true"] .nais-ref-thumb:hover,
  html[data-nais-privacy="true"] .nais-ref-picker .nais-img-btn:hover img,
  html[data-nais-privacy="true"] .nais-style-trigger:hover .nais-style-trigger-thumb img,
  [data-privacy="true"] .nais-preview-stage:hover .nais-preview-img,
  [data-privacy="true"] .nais-medium-stage:hover img,
  [data-privacy="true"] .nais-gallery-preview:hover img,
  [data-privacy="true"] .nais-preset-cover-btn:hover img,
  [data-privacy="true"] .nais-style-option:hover .nais-style-option-thumb img,
  [data-privacy="true"] .nais-lightbox-stage:hover .nais-lightbox-img,
  [data-privacy="true"] .nais-thumb:hover img,
  [data-privacy="true"] .nais-tail-thumb:hover img,
  [data-privacy="true"] .nais-ref-thumb:hover,
  [data-privacy="true"] .nais-ref-picker .nais-img-btn:hover img,
  [data-privacy="true"] .nais-style-trigger:hover .nais-style-trigger-thumb img { filter: none; }
}

@media (prefers-reduced-motion: reduce) {
  .nais-spinner { animation: none; }
  .nais-btn, .nais-pill, .nais-switch, .nais-switch-thumb, .nais-gallery-card, .nais-gallery-img-wrap img, .nais-thumb,
  .nais-preview-img, .nais-medium-stage img, .nais-preset-cover-btn img, .nais-lightbox-img,
  .nais-preset-v2-card, .nais-preset-hero .nais-preset-hero-change,
  .nais-preset-card-row .nais-preset-cover-btn, .nais-preset-cover-empty,
  .nais-thumb img, .nais-tail-thumb img, .nais-ref-thumb, .nais-ref-picker img,
  .nais-style-trigger, .nais-style-trigger-thumb img, .nais-style-option, .nais-style-option-thumb img, .nais-style-option-zoom {
    transition: none;
  }
}
`;

    // --- Crisp self-contained inline SVG icons ---
    function Icon({ size = 14, children, viewBox = '0 0 24 24' }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        style: { flex: 'none' },
      }, children);
    }

    function StudioIcon({ size = 16 }) {
      return h(Icon, { size }, [
        h('rect', { key: 'r', x: 3, y: 5, width: 15, height: 15, rx: 3 }),
        h('path', { key: 'm', d: 'M6 17l3.5-4.2a1 1 0 0 1 1.5 0L13 15l1.5-1.6a1 1 0 0 1 1.5 0L18 16' }),
        h('circle', { key: 'c', cx: 8, cy: 9.5, r: 1.1, fill: 'currentColor', stroke: 'none' }),
        h('path', { key: 's', d: 'M19 2.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z', fill: 'currentColor', stroke: 'none' }),
      ]);
    }

    function SparklesIcon({ size = 14 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M12 3l1.7 4.6L18.3 9.3l-4.6 1.7L12 15.6l-1.7-4.6-4.6-1.7 4.6-1.7L12 3z' }),
        h('path', { key: 'b', d: 'M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z', fill: 'currentColor', stroke: 'none' }),
      ]);
    }

    function PaletteIcon({ size = 14 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M12 21a9 9 0 1 1 8.8-11c.4 1.9-1 3.5-2.9 3.5h-1.6a1.8 1.8 0 0 0-1.3 3c.9 1 .2 2.5-1.2 2.5H12z' }),
        h('circle', { key: 'b', cx: 8.5, cy: 10, r: 1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { key: 'c', cx: 12, cy: 7.5, r: 1, fill: 'currentColor', stroke: 'none' }),
        h('circle', { key: 'd', cx: 15.5, cy: 9.5, r: 1, fill: 'currentColor', stroke: 'none' }),
      ]);
    }

    function GalleryIcon({ size = 14 }) {
      return h(Icon, { size }, [
        h('rect', { key: 'a', x: 3, y: 4, width: 18, height: 16, rx: 3 }),
        h('circle', { key: 'b', cx: 8.5, cy: 9.5, r: 1.5 }),
        h('path', { key: 'c', d: 'M21 15l-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18' }),
      ]);
    }

    function PlugIcon({ size = 14 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M12 22v-5' }),
        h('path', { key: 'b', d: 'M9 8V2' }),
        h('path', { key: 'c', d: 'M15 8V2' }),
        h('path', { key: 'd', d: 'M18 8v4a6 6 0 0 1-12 0V8z' }),
      ]);
    }

    function SlidersIcon({ size = 14 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3' }),
        h('path', { key: 'b', d: 'M2 14h4M10 8h4M18 16h4' }),
      ]);
    }

    function UsersIcon({ size = 14 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }),
        h('circle', { key: 'b', cx: 9, cy: 7, r: 3.5 }),
        h('path', { key: 'c', d: 'M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a3.5 3.5 0 0 1 0 6.75' }),
      ]);
    }

    function SwapIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M7 16l-4-4 4-4M3 12h18M17 8l4 4-4 4' }),
      ]);
    }

    function DownloadIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3' }),
      ]);
    }

    function RefreshIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M21 12a9 9 0 1 1-2.64-6.36L21 8' }),
        h('path', { key: 'b', d: 'M21 3v5h-5' }),
      ]);
    }

    function LockIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('rect', { key: 'a', x: 5, y: 11, width: 14, height: 10, rx: 2 }),
        h('path', { key: 'b', d: 'M8 11V7a4 4 0 0 1 8 0v4' }),
      ]);
    }

    function PlusIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M12 5v14M5 12h14' }),
      ]);
    }

    function SidebarOpenIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('rect', { key: 'a', x: 3, y: 4, width: 18, height: 16, rx: 2.5 }),
        h('path', { key: 'b', d: 'M15 4v16' }),
      ]);
    }

    function SaveIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('path', { key: 'a', d: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z' }),
        h('path', { key: 'b', d: 'M17 21v-8H7v8M7 3v5h8' }),
      ]);
    }

    function ZoomIcon({ size = 13 }) {
      return h(Icon, { size }, [
        h('circle', { key: 'a', cx: 11, cy: 11, r: 7 }),
        h('path', { key: 'b', d: 'M21 21l-4.35-4.35M11 8v6M8 11h6' }),
      ]);
    }

    function GuideArtwork({ size = 22 } = {}) {
      return h('svg', { width: size, height: size, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 6, y: 9, width: 20, height: 19, rx: 4, stroke: '#5B6CF0', strokeWidth: 2.2 }),
        h('path', { d: 'M9.5 24l4.8-5.5a1.2 1.2 0 0 1 1.8 0l2.8 3.1 2-2.1a1.2 1.2 0 0 1 1.8 0L25.5 23', stroke: '#5B6CF0', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('circle', { cx: 12.5, cy: 14.5, r: 1.7, fill: '#5B6CF0' }),
        h('path', { d: 'M26 6l1.2 3.1 3.1 1.2-3.1 1.2L26 14.6l-1.2-3.1-3.1-1.2 3.1-1.2L26 6z', fill: '#E89B4C' })
      );
    }

    // --- Reusable Accessible Switch ---
    function ToggleSwitch({ checked, onChange, label, disabled = false }) {
      return h('span', {
        className: 'nais-switch-wrap',
        'data-disabled': disabled ? 'true' : 'false',
        onClick: () => { if (!disabled) onChange(!checked); },
      },
        h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': Boolean(checked),
          'aria-label': label,
          disabled,
          className: 'nais-switch',
          onClick: (e) => {
            e.stopPropagation();
            if (!disabled) onChange(!checked);
          },
        }, h('span', { className: 'nais-switch-thumb' })),
        h('span', null, label)
      );
    }

    // --- API helpers ---
    async function apiGet(path) {
      const res = await fetch(`${API_BASE}${path}`, { method: 'GET' });
      const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
      if (!res.ok || data?.ok === false) throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
      return data;
    }

    async function apiPost(path, body, signal) {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
        signal,
      });
      const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
      if (!res.ok || data?.ok === false) throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
      return data;
    }

    function joinTags(parts) {
      return parts
        .map((p) => (typeof p === 'string' ? p.trim().replace(/^,+|,+$/g, '').trim() : ''))
        .filter(Boolean)
        .join(', ');
    }

    function mergePromptPreview(prompt, negativePrompt, preset, applyStylePreset) {
      if (!preset || !applyStylePreset) {
        return { finalPrompt: (prompt || '').trim(), finalNegative: (negativePrompt || '').trim() };
      }
      return {
        finalPrompt: joinTags([preset.positivePrefix, prompt, preset.positiveSuffix]),
        finalNegative: joinTags([negativePrompt, preset.negativeSuffix]),
      };
    }

    function parseCoord(raw, fallback = 0.5) {
      if (raw === '' || raw === null || raw === undefined) return fallback;
      const n = Number(raw);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(1, Math.max(0, n));
    }

    // Highlight tokens are text nodes only; never interpret a prompt as HTML.
    function tokenizeNaiPrompt(value) {
      const text = String(value || '');
      const tokens = [];
      let plain = '';
      const flush = () => { if (plain) { tokens.push({ text: plain }); plain = ''; } };
      for (let i = 0; i < text.length;) {
        const weight = text.slice(i).match(/^(-?(?:\d+(?:\.\d*)?|\.\d+))::/);
        if (weight) {
          flush();
          const end = text.indexOf('::', i + weight[0].length);
          const stop = end < 0 ? text.length : end + 2;
          tokens.push({ text: text.slice(i, stop), prefix: weight[0], kind: end < 0 ? 'warning' : Number(weight[1]) < 0 ? 'negative' : 'weight' });
          i = stop;
        } else if (text[i] === '{' || text[i] === '[') {
          flush();
          const open = text[i], close = open === '{' ? '}' : ']';
          let depth = 1, end = i + 1;
          for (; end < text.length && depth; end++) {
            if (text[end] === open) depth++;
            if (text[end] === close) depth--;
          }
          tokens.push({ text: text.slice(i, end), kind: open === '{' ? 'curly' : 'square' });
          i = end;
        } else { plain += text[i++]; }
      }
      flush();
      return tokens;
    }

    function HighlightedTextarea({ value = '', className = '', onScroll, onInput, ...props }) {
      const backdropRef = useRef(null);
      const textareaRef = useRef(null);
      const tokens = useMemo(() => tokenizeNaiPrompt(value), [value]);
      const sync = () => {
        const el = textareaRef.current, back = backdropRef.current;
        if (!el || !back) return;
        const sbw = Math.max(0, el.offsetWidth - el.clientWidth - (el.clientLeft * 2));
        back.style.paddingRight = `${10 + sbw}px`;
        back.scrollTop = el.scrollTop;
        back.scrollLeft = el.scrollLeft;
      };
      useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
        observer?.observe(el);
        sync();
        return () => observer?.disconnect();
      }, [value]);
      return h('div', { className: 'nais-hl-wrap' },
        h('pre', { className: 'nais-hl-backdrop', ref: backdropRef, 'aria-hidden': 'true' },
          tokens.map((token, i) => h('span', { key: i, className: token.kind ? `nais-hl-${token.kind}` : undefined },
            token.prefix ? h(React.Fragment, null,
              h('span', { className: 'nais-hl-prefix' }, token.prefix),
              token.text.slice(token.prefix.length, token.kind === 'warning' ? undefined : -2),
              token.kind !== 'warning' ? h('span', { className: 'nais-hl-prefix' }, '::') : null
            ) : token.text)),
          value.endsWith('\n') ? '\n ' : null
        ),
        h('textarea', { ...props, ref: textareaRef, value, className: `${className} nais-textarea nais-hl-textarea`,
          spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off',
          onScroll: (e) => {
            sync();
            onScroll?.(e);
          },
          onInput: (e) => {
            sync();
            onInput?.(e);
          },
        })
      );
    }

    function CharacterCoordBoard({ characters, params, updateChar, patchParams, t }) {
      const stageRef = useRef(null);
      const dragRef = useRef(null);
      const [selected, setSelected] = useState(0);
      const place = (idx, e) => {
        const rect = stageRef.current?.getBoundingClientRect();
        if (!rect || !rect.width || !rect.height) return;
        const x = Number(parseCoord((e.clientX - rect.left) / rect.width).toFixed(2));
        const y = Number(parseCoord((e.clientY - rect.top) / rect.height).toFixed(2));
        updateChar(idx, { center: { x, y } });
        if (!params.useCoords) patchParams({ useCoords: true });
      };
      const ratio = Math.max(.1, Number(params.width) / Number(params.height) || 1);
      return h('div', { className: 'nais-section' },
        h('div', { className: 'nais-row-between' },
          h('span', { className: 'nais-label' }, t('coords.title')),
          h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => {
            const n = characters.length;
            characters.forEach((ch, i) => updateChar(i, { center: { x: n === 1 ? .5 : Number((.5 + (i / (n - 1) - .5) * (n === 2 ? .44 : .56)).toFixed(2)), y: .5 } }));
          } }, t('coords.reset'))
        ),
        h('div', { className: 'nais-muted' }, t('coords.tip')),
        h('div', { className: 'nais-coord-stage', ref: stageRef, style: { width: `${Math.min(220, 190 * ratio)}px`, maxWidth: '100%', aspectRatio: `${params.width} / ${params.height}`, maxHeight: '190px' },
          onPointerMove: (e) => { if (dragRef.current !== null) place(dragRef.current, e); },
          onPointerUp: (e) => { if (dragRef.current !== null) place(dragRef.current, e); dragRef.current = null; },
          onPointerCancel: () => { dragRef.current = null; },
          onLostPointerCapture: () => { dragRef.current = null; },
        },
          h('div', { className: 'nais-coord-grid' }, Array.from({ length: 25 }, (_, i) => h('button', {
            key: i, type: 'button', className: 'nais-coord-cell', title: `${'ABCDE'[i % 5]}${Math.floor(i / 5) + 1}`,
            onClick: () => { updateChar(Math.min(selected, characters.length - 1), { center: { x: (i % 5 + .5) / 5, y: (Math.floor(i / 5) + .5) / 5 } }); patchParams({ useCoords: true }); },
          }, `${'ABCDE'[i % 5]}${Math.floor(i / 5) + 1}`))),
          characters.map((ch, i) => h('button', { key: ch.id || i, type: 'button', className: 'nais-coord-pin',
            title: `C${i + 1} · ${ch.label || ''} (${ch.center?.x ?? .5}, ${ch.center?.y ?? .5})`,
            style: { left: `${parseCoord(ch.center?.x) * 100}%`, top: `${parseCoord(ch.center?.y) * 100}%`, background: `hsl(${(i * 137 + 205) % 360} 55% 40%)` },
            'aria-pressed': selected === i,
            onPointerDown: (e) => { if (e.button !== 0) return; e.preventDefault(); setSelected(i); dragRef.current = i; e.currentTarget.setPointerCapture(e.pointerId); place(i, e); },
            onKeyDown: (e) => {
              const dirs = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] };
              if (!dirs[e.key]) return;
              e.preventDefault(); setSelected(i);
              updateChar(i, { center: { x: Number(parseCoord(parseCoord(ch.center?.x) + dirs[e.key][0]).toFixed(2)), y: Number(parseCoord(parseCoord(ch.center?.y) + dirs[e.key][1]).toFixed(2)) } });
              patchParams({ useCoords: true });
            },
          }, `C${i + 1}`))
        )
      );
    }

    function readImageFile(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error('Unable to read image'));
        reader.readAsDataURL(file);
      });
    }

    function loadImageElement(src, signal) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        let timer;
        const cleanup = () => { clearTimeout(timer); image.onload = null; image.onerror = null; signal?.removeEventListener('abort', abort); };
        const fail = (err) => { cleanup(); image.src = ''; reject(err); };
        const abort = () => fail(new DOMException('Aborted', 'AbortError'));
        if (signal?.aborted) { abort(); return; }
        image.onload = () => { const valid = image.naturalWidth && image.naturalHeight; cleanup(); valid ? resolve(image) : reject(new Error('Invalid image dimensions')); };
        image.onerror = () => fail(new Error('Unable to load reference image'));
        signal?.addEventListener('abort', abort, { once: true });
        timer = setTimeout(() => fail(new Error('Reference image loading timed out')), 30000);
        image.src = src;
      });
    }

    async function normalizeImg2ImgBase64(src, targetW, targetH, signal) {
      const image = await loadImageElement(src, signal);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(Number(targetW) || 832));
      canvas.height = Math.max(1, Math.round(Number(targetH) || 1216));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is unavailable');
      const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
      const w = image.naturalWidth * scale, ht = image.naturalHeight * scale;
      ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - ht) / 2, w, ht);
      return canvas.toDataURL('image/png').split(',')[1];
    }

    async function normalizePreciseRefBase64(src, isV5, signal) {
      const image = await loadImageElement(src, signal);
      const ratio = image.naturalWidth / image.naturalHeight;
      const buckets = [{ w: 832, h: 1216 }, { w: 1216, h: 832 }, { w: 1024, h: 1024 }, { w: 768, h: 1344 }, { w: 1344, h: 768 }, { w: 704, h: 1408 }, { w: 1408, h: 704 }];
      const { w, h: ht } = isV5
        ? buckets.reduce((best, bucket) => Math.abs(bucket.w / bucket.h - ratio) < Math.abs(best.w / best.h - ratio) ? bucket : best)
        : ratio < .85 ? { w: 1024, h: 1536 } : ratio > 1.18 ? { w: 1536, h: 1024 } : { w: 1472, h: 1472 };
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = ht;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is unavailable');
      if (!isV5) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, ht); }
      const scale = (isV5 ? Math.max : Math.min)(w / image.naturalWidth, ht / image.naturalHeight);
      const dw = image.naturalWidth * scale, dh = image.naturalHeight * scale;
      ctx.drawImage(image, (w - dw) / 2, (ht - dh) / 2, dw, dh);
      return canvas.toDataURL('image/png').split(',')[1];
    }

    function referenceSource(ref) {
      if (ref?.refId) return `${API_BASE}/ref-image?id=${encodeURIComponent(ref.refId)}`;
      if (ref?.url) return ref.url;
      throw new Error('Reference image is not saved. Please upload it again.');
    }

    function referenceMetadata(img2img, preciseRefs, model) {
      const v5 = isV5Model(model);
      return {
        img2img: img2img ? { enabled: img2img.enabled !== false, refId: img2img.refId, strength: img2img.strength ?? .65, noise: img2img.noise ?? 0, name: img2img.name || '' } : null,
        preciseRefs: (preciseRefs || []).map((ref) => ({ id: ref.id, enabled: ref.enabled !== false, refId: ref.refId, mode: !v5 && ref.mode === 'costume' ? 'character' : ref.mode || 'character', strength: Math.min(v5 ? 5 : 1, Math.max(0, Number(ref.strength ?? 1))), fidelity: ref.fidelity ?? 1, preferSameOutfit: ref.preferSameOutfit ?? ref.mode === 'character&style', name: ref.name || '' })),
      };
    }

    async function prepareGenerationReferences(draft, signal) {
      const metadata = referenceMetadata(draft.img2img, draft.preciseRefs, draft.params?.model);
      const active = metadata.preciseRefs.filter((r) => r.enabled);
      const params = { ...draft.params };
      if (active.length && isV5MediumModel(params.model)) params.model = 'nai-diffusion-5-full';
      return { params,
        img2img: metadata.img2img?.enabled ? { ...metadata.img2img, imageBase64: await normalizeImg2ImgBase64(referenceSource(draft.img2img), params.width, params.height, signal) } : metadata.img2img,
        preciseRefs: await Promise.all(metadata.preciseRefs.map(async (ref, i) => ref.enabled ? { ...ref, imageBase64: await normalizePreciseRefBase64(referenceSource(draft.preciseRefs[i]), isV5Model(params.model), signal) } : ref)),
      };
    }

    function currentSessionId(draft) {
      if (draft?.sessionId) return draft.sessionId;
      try {
        const location = window.location;
        const query = new URLSearchParams(location.search);
        const explicit = query.get('sessionId') || query.get('session');
        if (explicit) return explicit;
        const match = `${location.pathname}${location.hash}`.match(/(?:sessions?|conversations?|chat)[/=]([^/?#&]+)/i) || location.hash.match(/sessionId=([^&]+)/i);
        return match ? decodeURIComponent(match[1]) : '';
      } catch { return ''; }
    }

    // Pure helpers are also embedded verbatim in the click-created worker for testing.
    function calcWaifu2xSeamConfig(srcH, srcW, scale = 2, offset = 16, tileSize = 256, blendSize = 16) {
      const yH = srcH * scale, yW = srcW * scale;
      const inputOffset = Math.ceil(offset / scale);
      const inputBlendSize = Math.ceil(blendSize / scale);
      const inputTileStep = tileSize - (inputOffset * 2 + inputBlendSize);
      if (!(srcH > 0 && srcW > 0 && scale > 0 && inputTileStep > 0)) throw new Error('Invalid Waifu2x dimensions');
      const outputTileStep = inputTileStep * scale;
      let hBlocks = 0, inputH = 0;
      while (inputH < srcH + inputOffset * 2) { inputH = hBlocks * inputTileStep + tileSize; hBlocks++; }
      let wBlocks = 0, inputW = 0;
      while (inputW < srcW + inputOffset * 2) { inputW = wBlocks * inputTileStep + tileSize; wBlocks++; }
      const pad = [inputOffset, inputW - (srcW + inputOffset), inputOffset, inputH - (srcH + inputOffset)];
      return { yH, yW, inputOffset, inputBlendSize, inputTileStep, outputTileStep, hBlocks, wBlocks, yBufferH: inputH * scale, yBufferW: inputW * scale, pad };
    }

    function buildWaifu2xBlendFilter(scale = 2, offset = 16, tileSize = 256, blendSize = 16) {
      const size = tileSize * scale - offset * 2;
      const filter = new Float32Array(size * size);
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const dist = Math.min(r, c, size - 1 - r, size - 1 - c);
          filter[r * size + c] = dist >= blendSize ? 1.0 : (dist + 1) / (blendSize + 1);
        }
      }
      return { size, filter };
    }

    function waifu2xWorkerMain() {
      let cancelled = false;
      self.onmessage = async ({ data }) => {
        if (data.type === 'cancel') { cancelled = true; return; }
        if (data.type !== 'upscale') return;
        cancelled = false;
        let session = null, paddedInput = null, pixels = null, weights = null, rgba = null;
        let failure = null;
        const { srcW, srcH, baseHref, noiseLevel } = data;
        try {
          const ortDir = new URL('./api/novelai-studio/waifu2x/', baseHref).href;
          if (!self.ort) importScripts(ortDir + 'ort.min.js');
          const ort = self.ort;
          ort.env.wasm.wasmPaths = ortDir;
          ort.env.wasm.proxy = false;
          ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, self.navigator?.hardwareConcurrency || 4) : 1;
          const modelUrl = ortDir + 'model?noise=' + encodeURIComponent(noiseLevel);
          try {
            session = await ort.InferenceSession.create(modelUrl, { executionProviders: self.navigator?.gpu ? ['webgpu', 'wasm'] : ['wasm'], logSeverityLevel: 3 });
          } catch (err) {
            if (!self.navigator?.gpu) throw err;
            session = await ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'], logSeverityLevel: 3 });
          }
          const cfg = calcWaifu2xSeamConfig(srcH, srcW);
          const { size: outTile, filter } = buildWaifu2xBlendFilter();
          const paddedH = srcH + cfg.pad[2] + cfg.pad[3], paddedW = srcW + cfg.pad[0] + cfg.pad[1];
          const inputPlane = paddedH * paddedW, bufferPlane = cfg.yBufferH * cfg.yBufferW;
          let source = new Uint8ClampedArray(data.rgbaBuffer);
          paddedInput = new Float32Array(3 * inputPlane);
          for (let py = 0; py < paddedH; py++) {
            const sy = Math.min(srcH - 1, Math.max(0, py - cfg.pad[2]));
            for (let px = 0; px < paddedW; px++) {
              const sx = Math.min(srcW - 1, Math.max(0, px - cfg.pad[0]));
              const si = (sy * srcW + sx) * 4, di = py * paddedW + px, alpha = source[si + 3] / 255;
              for (let ch = 0; ch < 3; ch++) paddedInput[ch * inputPlane + di] = alpha * (source[si + ch] / 255) + (1 - alpha);
            }
          }
          source = null;
          data.rgbaBuffer = null;
          pixels = new Float32Array(3 * bufferPlane);
          weights = new Float32Array(bufferPlane);
          const tilePlane = 256 * 256, outPlane = outTile * outTile;
          const totalBlocks = cfg.hBlocks * cfg.wBlocks;
          let done = 0;
          for (let hi = 0; hi < cfg.hBlocks; hi++) {
            for (let wi = 0; wi < cfg.wBlocks; wi++) {
              if (cancelled) throw new Error('Cancelled');
              const tileData = new Float32Array(3 * tilePlane);
              for (let ch = 0; ch < 3; ch++) {
                for (let row = 0; row < 256; row++) {
                  const start = ch * inputPlane + (hi * cfg.inputTileStep + row) * paddedW + wi * cfg.inputTileStep;
                  tileData.set(paddedInput.subarray(start, start + 256), ch * tilePlane + row * 256);
                }
              }
              // color_stability: identical RGB tiles bypass neural inference.
              let constant = true;
              for (let i = 1; i < tilePlane && constant; i++) {
                for (let ch = 0; ch < 3; ch++) {
                  if (tileData[ch * tilePlane + i] !== tileData[ch * tilePlane]) { constant = false; break; }
                }
              }
              let input = null, out = null;
              try {
                let tileY;
                if (constant) {
                  tileY = new Float32Array(3 * outPlane);
                  for (let ch = 0; ch < 3; ch++) tileY.fill(tileData[ch * tilePlane], ch * outPlane, (ch + 1) * outPlane);
                } else {
                  input = new ort.Tensor('float32', tileData, [1, 3, 256, 256]);
                  out = await session.run({ x: input });
                  tileY = out.y.data;
                  if (tileY.length !== 3 * outPlane) throw new Error('Unexpected Waifu2x output dimensions');
                }
                for (let r = 0; r < outTile; r++) {
                  const bufferRow = (hi * cfg.outputTileStep + r) * cfg.yBufferW + wi * cfg.outputTileStep;
                  for (let c = 0; c < outTile; c++) {
                    const ti = r * outTile + c, bi = bufferRow + c;
                    const oldW = weights[bi], nextW = oldW + filter[ti], ratio = oldW / nextW, nr = 1 - ratio;
                    weights[bi] = nextW;
                    for (let ch = 0; ch < 3; ch++) pixels[ch * bufferPlane + bi] = pixels[ch * bufferPlane + bi] * ratio + tileY[ch * outPlane + ti] * nr;
                  }
                }
              } finally {
                input?.dispose?.();
                if (out) for (const tensor of Object.values(out)) tensor.dispose?.();
              }
              self.postMessage({ type: 'progress', done: ++done, total: totalBlocks });
            }
          }
          rgba = new Uint8ClampedArray(cfg.yW * cfg.yH * 4);
          // The model already removes the 16 output-pixel context on each edge.
          // Crop from the origin, not inputOffset * scale (which would shift seams).
          for (let y = 0; y < cfg.yH; y++) {
            for (let x = 0; x < cfg.yW; x++) {
              const bi = y * cfg.yBufferW + x, di = (y * cfg.yW + x) * 4;
              for (let ch = 0; ch < 3; ch++) rgba[di + ch] = Math.min(255, Math.max(0, Math.floor(pixels[ch * bufferPlane + bi] * 255 + 0.49999)));
              rgba[di + 3] = 255;
            }
          }
        } catch (err) {
          failure = String(err?.message || err);
        } finally {
          pixels = weights = paddedInput = null;
          try { if (session) await session.release(); }
          catch (err) { failure = failure || String(err?.message || err); }
          session = null;
        }
        if (failure) self.postMessage({ type: 'error', error: failure });
        else self.postMessage({ type: 'done', width: srcW * 2, height: srcH * 2, rgbaBuffer: rgba.buffer }, [rgba.buffer]);
      };
    }

    function buildWaifu2xWorkerScript() {
      return `${calcWaifu2xSeamConfig.toString()}\n${buildWaifu2xBlendFilter.toString()}\n(${waifu2xWorkerMain.toString()})();`;
    }

    function UpscaleButton({ bus, item, t, compact = false, onUpscaled = null, onError = null }) {
      const snap = useStudioBus(bus);
      if (!item?.id || item.isCover) return null;
      const task = snap.upscaleTasks[item.id];
      const active = task && ['preparing', 'running', 'saving'].includes(task.status);
      if (!active && item.upscaleFactor >= 2) return h('span', { className: 'nais-badge nais-badge-accent' }, '2x HD');
      return h('button', { type: 'button', className: 'nais-btn nais-btn-sm', title: active ? t('card.cancel') : task?.error || t('waifu2x.upscale'),
        'aria-live': 'polite', onClick: (e) => {
          e.stopPropagation();
          if (active) { bus.cancelUpscale(item.id); return; }
          void bus.upscaleImage(item).then((res) => onUpscaled?.(res)).catch((err) => {
            if (err?.name !== 'AbortError') onError?.(String(err?.message || err));
          });
        },
      }, active ? h('span', { className: 'nais-spinner', style: { width: '12px', height: '12px', borderWidth: '2px' } }) : null,
        active ? task.status === 'preparing' ? t('waifu2x.preparing') : task.status === 'saving' ? t('waifu2x.saving') : `2x ${Math.round(task.done / Math.max(1, task.total) * 100)}%` : compact ? '2x' : t('waifu2x.upscale'));
    }

    function StarButton({ bus, item, t, onError, overlay = false }) {
      const snap = useStudioBus(bus);
      const [busy, setBusy] = useState(false);
      const latest = snap.history.find((x) => x.id === item.id) || item;
      return h('button', { type: 'button', className: `nais-btn nais-btn-sm nais-star${overlay ? ' nais-star-overlay' : ''}`, 'data-starred': Boolean(latest.starred), 'aria-pressed': Boolean(latest.starred), 'aria-label': t(latest.starred ? 'gallery.unstar' : 'gallery.star'), title: t(latest.starred ? 'gallery.unstar' : 'gallery.star'), disabled: busy,
        onClick: async (e) => {
          e.stopPropagation(); setBusy(true);
          try { const starred = !latest.starred; const result = await apiPost('/gallery/star', { id: item.id, starred }); bus.toggleImageStarLocal(item.id, result.item?.starred ?? starred); }
          catch (err) { onError?.(String(err?.message || err)); }
          finally { setBusy(false); }
        },
      }, latest.starred ? '★' : '☆');
    }

    // --- Shared client-side store so inline cards & right sidebar stay in sync ---
    const LS_CONFIG_KEY = 'dsh.novelai-studio.v1.lastConfig';
    const LS_SIDEBAR_KEY = 'dsh.novelai-studio.v1.sidebarDraft';

    function readStorageJson(key) {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return null;
        const raw = window.localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
      } catch {
        return null;
      }
    }

    function writeStorageJson(key, value) {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return;
        if (value === null || value === undefined) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    }

    function normalizeModelList(rawModels, fallbackModels) {
      const list = Array.isArray(rawModels) && rawModels.length > 0 ? rawModels : fallbackModels;
      const seen = new Set();
      const out = [];
      for (const m of list) {
        if (!m || typeof m !== 'object') continue;
        const isOldMedium = m.id === 'nai-diffusion-5-medium';
        const norm = isOldMedium
          ? { id: 'nai-diffusion-5-full-medium', label: 'NAI Diffusion V5 Full (Medium)', family: 'v5-medium' }
          : m;
        if (!seen.has(norm.id)) {
          seen.add(norm.id);
          out.push(norm);
        }
      }
      return out.length > 0 ? out : fallbackModels;
    }

    function normalizeModelId(id) {
      return id === 'nai-diffusion-5-medium' ? 'nai-diffusion-5-full-medium' : id;
    }

    function isV5MediumModel(modelId) {
      const id = String(modelId || '').toLowerCase();
      return id === 'nai-diffusion-5-full-medium' || id === 'nai-diffusion-5-medium' || id.includes('5-full-medium');
    }

    function isV5Model(modelId) {
      const id = String(modelId || '').toLowerCase();
      return id.includes('diffusion-5') || id.includes('v5');
    }

    function normalizeMaxConcurrency(value) {
      const n = Number(value ?? 5);
      return Number.isFinite(n) ? Math.min(10, Math.max(1, Math.round(n))) : 5;
    }

    function createStudioBus() {
      let syncCounter = 1;
      const baseDefaults = {
        model: 'nai-diffusion-5-full',
        width: 832,
        height: 1216,
        steps: 28,
        scale: 5,
        cfgRescale: 0,
        sampler: 'k_euler_ancestral',
        noiseSchedule: 'karras',
        seed: 0,
        ucPreset: 0,
        qualityToggle: true,
        varietyPlus: false,
        useCoords: false,
      };
      const cachedConfig = readStorageJson(LS_CONFIG_KEY);
      const cachedSidebar = readStorageJson(LS_SIDEBAR_KEY);
      let privacyBlur = Boolean(cachedConfig?.privacyBlur);
      if (cachedConfig?.privacyBlur == null) {
        try { privacyBlur = window.localStorage.getItem('dsh.novelai-studio.v1.privacyBlur') === 'true'; } catch {}
      }

      let snapshot = {
        loaded: false,
        loading: false,
        error: null,
        activeEndpointId: typeof cachedConfig?.activeEndpointId === 'string' && cachedConfig.activeEndpointId ? cachedConfig.activeEndpointId : 'official',
        activePresetId: typeof cachedConfig?.activePresetId === 'string' && cachedConfig.activePresetId ? cachedConfig.activePresetId : 'anime-luminous',
        applyStylePreset: typeof cachedConfig?.applyStylePreset === 'boolean' ? cachedConfig.applyStylePreset : true,
        showStylePrompt: typeof cachedConfig?.showStylePrompt === 'boolean' ? cachedConfig.showStylePrompt : false,
        privacyBlur,
        outputDir: '',
        maxConcurrency: normalizeMaxConcurrency(cachedConfig?.maxConcurrency),
        defaultOutputDir: '',
        defaults: cachedConfig?.defaults && typeof cachedConfig.defaults === 'object'
          ? { ...baseDefaults, ...cachedConfig.defaults, model: normalizeModelId(cachedConfig.defaults.model || baseDefaults.model), seed: 0 }
          : { ...baseDefaults },
        endpoints: [],
        presets: [],
        history: [],
        recentDrafts: [],
        models: [
          { id: 'nai-diffusion-5-full', label: 'NAI Diffusion V5 Full', family: 'v5' },
          { id: 'nai-diffusion-5-full-medium', label: 'NAI Diffusion V5 Full (Medium)', family: 'v5-medium' },
          { id: 'nai-diffusion-5-curated', label: 'NAI Diffusion V5 Curated', family: 'v5' },
          { id: 'nai-diffusion-4-5-full', label: 'NAI Diffusion V4.5 Full', family: 'v45' },
          { id: 'nai-diffusion-4-5-curated', label: 'NAI Diffusion V4.5 Curated', family: 'v45' },
        ],
        drafts: {},
        draftImages: {},
        inlineTasks: {},
        upscaleTasks: {},
        waifu2xNoise: [-1, 0, 1, 2].includes(cachedConfig?.waifu2xNoise) ? cachedConfig.waifu2xNoise : 0,
        deleteFile: (() => { try { return window.localStorage.getItem('dsh.novelai-studio.v1.deleteFile') === 'true'; } catch { return false; } })(),
        sidebarDraft: cachedSidebar && typeof cachedSidebar === 'object' ? cachedSidebar : null,
        sidebarSyncRev: 0,
        sidebarTab: 'studio',
      };
      const listeners = new Set();
      const syncedToolCalls = new Set();
      let inflightLoad = null;
      let persistTimer = null;
      let pendingConfigPatch = null;
      let configMutationSeq = 0;
      let lastRefreshAt = 0;
      let lastExternalFollowAt = Date.now();
      let historyMutationSeq = 0;
      let refreshRequestSeq = 0;
      const deletedImageIds = new Set();
      const starredOverrides = new Map();
      const inlineDraftIds = new Map();
      const normalizeImages = (list) => (list || []).filter((x) => !deletedImageIds.has(x.id)).map((x) => starredOverrides.has(x.id) ? { ...x, starred: starredOverrides.get(x.id) } : x);

      function emit() {
        for (const fn of [...listeners]) {
          try { fn(); } catch {}
        }
      }

      function saveConfigCache(st) {
        writeStorageJson(LS_CONFIG_KEY, {
          activeEndpointId: st.activeEndpointId,
          activePresetId: st.activePresetId,
          applyStylePreset: st.applyStylePreset,
          showStylePrompt: Boolean(st.showStylePrompt),
          privacyBlur: Boolean(st.privacyBlur),
          waifu2xNoise: st.waifu2xNoise,
          maxConcurrency: normalizeMaxConcurrency(st.maxConcurrency),
          defaults: { ...st.defaults, seed: 0 },
        });
      }

      function setShowStylePrompt(visible) {
        const next = Boolean(visible);
        snapshot = { ...snapshot, showStylePrompt: next };
        saveConfigCache(snapshot);
        emit();
      }

      function setPrivacyBlur(enabled) {
        snapshot = { ...snapshot, privacyBlur: Boolean(enabled) };
        saveConfigCache(snapshot);
        if (typeof document !== 'undefined') {
          document.documentElement.dataset.naisPrivacy = snapshot.privacyBlur ? 'true' : 'false';
        }
        emit();
      }

      function update(patch) {
        if (patch.history) {
          historyMutationSeq += 1;
          patch = { ...patch, history: normalizeImages(patch.history) };
        }
        if (patch.draftImages) patch = { ...patch, draftImages: Object.fromEntries(Object.entries(patch.draftImages).map(([id, list]) => [id, normalizeImages(list)])) };
        snapshot = { ...snapshot, ...patch };
        emit();
      }

      // All heavyweight resources are created only by an explicit upscale request.
      let upscaleWorker = null, upscaleWorkerUrl = null, upscaleActive = null;
      let upscaleDraining = false, disposed = false;
      const upscaleQueue = [], upscaleJobs = new Map();
      let noiseSave = Promise.resolve(), noisePending = 0;

      function setWaifu2xNoise(value) {
        const noise = Number(value);
        if (![-1, 0, 1, 2].includes(noise)) return Promise.reject(new Error('Invalid denoise level'));
        configMutationSeq++;
        update({ waifu2xNoise: noise });
        saveConfigCache(snapshot);
        // Serialize rapid changes so an older response cannot overwrite the latest choice.
        noisePending++;
        const save = noiseSave.catch(() => {}).then(() => apiPost('/settings/update', { waifu2xNoise: noise })).finally(() => { noisePending--; });
        noiseSave = save;
        return save;
      }

      function destroyUpscaleWorker() {
        if (upscaleWorker) {
          upscaleWorker.onmessage = upscaleWorker.onerror = upscaleWorker.onmessageerror = null;
          upscaleWorker.terminate();
          upscaleWorker = null;
        }
        if (upscaleWorkerUrl) { URL.revokeObjectURL(upscaleWorkerUrl); upscaleWorkerUrl = null; }
      }

      function setUpscaleTask(id, patch) {
        const tasks = { ...snapshot.upscaleTasks };
        if (patch) tasks[id] = { ...tasks[id], ...patch };
        else delete tasks[id];
        update({ upscaleTasks: tasks });
      }

      function runUpscaleWorker(job, imageData, srcW, srcH) {
        return new Promise((resolve, reject) => {
          const signal = job.controller.signal;
          const cleanup = () => {
            signal.removeEventListener('abort', abort);
            if (upscaleWorker) upscaleWorker.onmessage = upscaleWorker.onerror = upscaleWorker.onmessageerror = null;
          };
          const fail = (err) => { cleanup(); destroyUpscaleWorker(); reject(err); };
          const abort = () => fail(new DOMException('Cancelled', 'AbortError'));
          if (signal.aborted) { abort(); return; }
          try {
            if (!upscaleWorker) {
              upscaleWorkerUrl = URL.createObjectURL(new Blob([buildWaifu2xWorkerScript()], { type: 'text/javascript' }));
              upscaleWorker = new Worker(upscaleWorkerUrl);
            }
            signal.addEventListener('abort', abort, { once: true });
            upscaleWorker.onerror = (e) => { e.preventDefault(); fail(new Error(e.message || 'Waifu2x worker failed')); };
            upscaleWorker.onmessageerror = () => fail(new Error('Unable to receive Waifu2x pixels'));
            upscaleWorker.onmessage = ({ data }) => {
              if (data.type === 'progress') setUpscaleTask(job.item.id, { status: 'running', done: data.done, total: data.total });
              else if (data.type === 'error') fail(new Error(data.error));
              else if (data.type === 'done') {
                // Worker posts done only AFTER awaiting session.release() in its finally.
                cleanup();
                if (!upscaleQueue.length) destroyUpscaleWorker();
                resolve(data);
              }
            };
            upscaleWorker.postMessage({ type: 'upscale', baseHref: document.baseURI, srcW, srcH, noiseLevel: job.noiseLevel, rgbaBuffer: imageData.data.buffer }, [imageData.data.buffer]);
          } catch (err) { fail(err); }
        });
      }

      async function processUpscale(job) {
        const { item, controller, noiseLevel } = job, signal = controller.signal;
        const startedAt = Date.now();
        let canvas = null, decoded = null, imageData = null, result = null, dataUrl = null;
        try {
          signal.throwIfAborted();
          decoded = await loadImageElement(item.url, signal);
          signal.throwIfAborted();
          const srcW = decoded.naturalWidth, srcH = decoded.naturalHeight;
          canvas = document.createElement('canvas'); canvas.width = srcW; canvas.height = srcH;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas is unavailable');
          ctx.drawImage(decoded, 0, 0);
          imageData = ctx.getImageData(0, 0, srcW, srcH);
          canvas.width = canvas.height = 0; canvas = null; decoded.src = ''; decoded = null;
          setUpscaleTask(item.id, { status: 'running' });
          result = await runUpscaleWorker(job, imageData, srcW, srcH);
          imageData = null;
          signal.throwIfAborted();
          setUpscaleTask(item.id, { status: 'saving' });
          canvas = document.createElement('canvas'); canvas.width = result.width; canvas.height = result.height;
          const outputCtx = canvas.getContext('2d');
          if (!outputCtx) throw new Error('Canvas is unavailable');
          outputCtx.putImageData(new ImageData(new Uint8ClampedArray(result.rgbaBuffer), result.width, result.height), 0, 0);
          dataUrl = canvas.toDataURL('image/png');
          canvas.width = canvas.height = 0; canvas = null;
          const width = result.width, height = result.height;
          result = null;
          const res = await apiPost('/waifu2x/save', { sourceImageId: item.id, dataUrl, noiseLevel, width, height, durationMs: Date.now() - startedAt }, signal);
          const record = res.image;
          if (!record?.id) throw new Error('Waifu2x save returned no image');
          const draftId = item.draftId || record.draftId || res.draft?.id;
          const draftImages = { ...snapshot.draftImages };
          const drafts = { ...snapshot.drafts };
          // Include inline fallback aliases as well as the canonical draft ID.
          const keys = new Set([draftId, ...Object.keys(draftImages).filter((key) => draftImages[key].some((img) => img.id === item.id))]);
          for (const key of keys) {
            if (!key) continue;
            const merged = new Map([...(res.draftImages || []), ...(draftImages[key] || [])].map((img) => [img.id, img]));
            merged.delete(record.id);
            draftImages[key] = [record, ...merged.values()];
            if (res.draft) drafts[key] = res.draft;
          }
          update({ history: [record, ...snapshot.history.filter((img) => img.id !== record.id)], draftImages, drafts });
          return record;
        } finally {
          if (canvas) canvas.width = canvas.height = 0;
          if (decoded) decoded.src = '';
          decoded = canvas = imageData = result = dataUrl = null;
        }
      }

      async function drainUpscales() {
        if (upscaleDraining) return;
        upscaleDraining = true;
        try {
          while (upscaleQueue.length && !disposed) {
            const job = upscaleQueue.shift();
            upscaleActive = job;
            try {
              const record = await processUpscale(job);
              upscaleJobs.delete(job.item.id);
              setUpscaleTask(job.item.id, null);
              job.resolve(record);
            } catch (err) {
              destroyUpscaleWorker();
              upscaleJobs.delete(job.item.id);
              setUpscaleTask(job.item.id, job.controller.signal.aborted ? null : { status: 'error', error: String(err?.message || err) });
              job.reject(err);
            } finally {
              upscaleActive = null;
              if (!upscaleQueue.length) destroyUpscaleWorker();
            }
          }
        } finally {
          destroyUpscaleWorker();
          upscaleDraining = false;
        }
      }

      function upscaleImage(item) {
        if (disposed || !item?.id || item.isCover || item.upscaleFactor >= 2) return Promise.reject(new Error('Image cannot be upscaled'));
        const existing = upscaleJobs.get(item.id);
        if (existing) return existing.promise;
        const job = { item: { ...item }, noiseLevel: snapshot.waifu2xNoise, controller: new AbortController() };
        job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
        upscaleJobs.set(item.id, job);
        upscaleQueue.push(job);
        setUpscaleTask(item.id, { status: 'preparing', done: 0, total: 0, error: '' });
        void drainUpscales();
        return job.promise;
      }

      function cancelUpscale(imageId) {
        const job = upscaleJobs.get(imageId);
        if (!job) return;
        job.controller.abort();
        if (upscaleActive === job) destroyUpscaleWorker();
        else {
          const index = upscaleQueue.indexOf(job);
          if (index >= 0) upscaleQueue.splice(index, 1);
          upscaleJobs.delete(imageId);
          job.reject(new DOMException('Cancelled', 'AbortError'));
        }
        setUpscaleTask(imageId, null);
        if (!upscaleQueue.length && (!upscaleActive || snapshot.upscaleTasks[upscaleActive.item.id]?.status === 'saving')) destroyUpscaleWorker();
      }

      function setDeleteFile(value) {
        try { window.localStorage.setItem('dsh.novelai-studio.v1.deleteFile', String(Boolean(value))); } catch {}
        update({ deleteFile: Boolean(value) });
      }

      function toggleImageStarLocal(id, starred) {
        starredOverrides.set(id, Boolean(starred));
        update({ history: snapshot.history, draftImages: snapshot.draftImages });
      }

      function recordGeneration(res, id, fallback) {
        const created = res.images || (res.image ? [res.image] : []);
        const merged = new Map((snapshot.draftImages[id] || []).map((img) => [img.id, img]));
        for (const img of [...(res.draftImages || []), ...created]) merged.set(img.id, img);
        const ids = new Set(created.map((x) => x.id));
        update({ history: [...created, ...snapshot.history.filter((x) => !ids.has(x.id))] });
        const draft = res.draft || fallback || snapshot.drafts[id];
        if (draft) setDraftLocal(id, draft, [...merged.values()].sort((a, b) => Number(b.createdAt) - Number(a.createdAt)));
        return created;
      }

      async function generateInline(item, effectiveDraft) {
        const key = item.draftId || item.callId || effectiveDraft.id;
        if (!key || snapshot.inlineTasks[key]?.status === 'running') return;
        const abortController = new AbortController();
        const task = { status: 'running', startedAt: Date.now(), abortController, error: '' };
        const setTask = (patch) => update({ inlineTasks: { ...snapshot.inlineTasks, [key]: { ...task, ...patch } } });
        setTask({});
        const endpointId = effectiveDraft.endpointId || snapshot.activeEndpointId;
        try {
          if (!snapshot.loaded) await refreshState();
          const draft = { ...effectiveDraft, endpointId, presetId: effectiveDraft.presetId || snapshot.activePresetId, params: { ...snapshot.defaults, ...effectiveDraft.params }, sessionId: currentSessionId(effectiveDraft) };
          let id = inlineDraftIds.get(key) || (item.hasServerDraft ? item.draftId : '');
          if (!id) {
            const saved = await apiPost('/draft/save', { ...draft, id: undefined }, abortController.signal);
            id = saved.draft.id; inlineDraftIds.set(key, id);
            setDraftLocal(id, saved.draft, saved.images || []);
            setDraftLocal(key, saved.draft, saved.images || []);
          }
          const refs = await prepareGenerationReferences(draft, abortController.signal);
          if (abortController.signal.aborted) throw new DOMException('Aborted', 'AbortError');
          const res = await apiPost('/generate', { ...draft, ...refs, draftId: id }, abortController.signal);
          recordGeneration(res, id, { ...draft, id });
          if (key !== id) setDraftLocal(key, snapshot.drafts[id], snapshot.draftImages[id]);
          setTask({ status: 'done', abortController: null });
        } catch (err) {
          setTask({ status: abortController.signal.aborted ? 'cancelled' : 'error', abortController: null, error: abortController.signal.aborted ? '' : String(err?.message || err) });
        }
      }

      async function addReferenceToStudio(image, kind) {
        const result = await apiPost('/refs/save', { imageId: image.id });
        const current = snapshot.sidebarDraft || { id: `blank-${Date.now()}`, prompt: '', negativePrompt: '', characters: [], params: snapshot.defaults, presetId: snapshot.activePresetId, endpointId: snapshot.activeEndpointId, applyStylePreset: snapshot.applyStylePreset };
        const ref = { id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, refId: result.refId, enabled: true, name: image.title || image.fileName || '', strength: kind === 'img2img' ? .65 : 1, noise: 0, fidelity: 1, mode: 'character', preferSameOutfit: false };
        focusInSidebar({ ...current, ...(kind === 'img2img' ? { img2img: ref } : { preciseRefs: [...(current.preciseRefs || []), ref] }) }, 'studio');
      }

      function rememberConfig(patch) {
        if (!patch || typeof patch !== 'object') return;
        configMutationSeq += 1;
        const nextEndpointId = typeof patch.activeEndpointId === 'string' && patch.activeEndpointId
          ? patch.activeEndpointId
          : snapshot.activeEndpointId;
        const nextPresetId = typeof patch.activePresetId === 'string' && patch.activePresetId
          ? patch.activePresetId
          : snapshot.activePresetId;
        const nextApply = typeof patch.applyStylePreset === 'boolean'
          ? patch.applyStylePreset
          : snapshot.applyStylePreset;
        const nextMaxConcurrency = patch.maxConcurrency !== undefined
          ? normalizeMaxConcurrency(patch.maxConcurrency)
          : snapshot.maxConcurrency;
        const nextDefaults = patch.defaults && typeof patch.defaults === 'object'
          ? { ...snapshot.defaults, ...patch.defaults, model: normalizeModelId(patch.defaults.model || snapshot.defaults.model), seed: 0 }
          : snapshot.defaults;

        snapshot = {
          ...snapshot,
          activeEndpointId: nextEndpointId,
          activePresetId: nextPresetId,
          applyStylePreset: nextApply,
          maxConcurrency: nextMaxConcurrency,
          defaults: nextDefaults,
        };
        saveConfigCache(snapshot);
        emit();

        pendingConfigPatch = {
          activeEndpointId: nextEndpointId,
          activePresetId: nextPresetId,
          applyStylePreset: nextApply,
          maxConcurrency: nextMaxConcurrency,
          defaults: nextDefaults,
        };
        if (persistTimer) clearTimeout(persistTimer);
        persistTimer = setTimeout(() => {
          persistTimer = null;
          const payload = pendingConfigPatch;
          pendingConfigPatch = null;
          if (!payload) return;
          void apiPost('/settings/update', payload).catch(() => {});
        }, 350);
      }

      async function refreshState(force = false) {
        if (inflightLoad && !force) return inflightLoad;
        lastRefreshAt = Date.now();
        const seqAtStart = configMutationSeq;
        const historyAtStart = historyMutationSeq;
        const requestSeq = ++refreshRequestSeq;
        update({ loading: true, error: null });
        inflightLoad = apiGet('/state')
          .then((data) => {
            if (requestSeq !== refreshRequestSeq) return data;
            const hasNewerLocalConfig = seqAtStart !== configMutationSeq || pendingConfigPatch !== null;
            const serverHistory = Array.isArray(data.history) ? data.history : [];
            let nextHistory = serverHistory;
            if (historyAtStart !== historyMutationSeq) {
              const serverIds = new Set(serverHistory.map((item) => item.id));
              const localOnly = (snapshot.history || []).filter((item) => item?.id && !serverIds.has(item.id) && !deletedImageIds.has(item.id));
              nextHistory = [...localOnly, ...serverHistory];
            }
            nextHistory = nextHistory.filter((item) => !deletedImageIds.has(item.id));
            const recentDrafts = Array.isArray(data.recentDrafts) ? data.recentDrafts : [];
            const nextState = {
              loaded: true,
              loading: false,
              error: null,
              activeEndpointId: hasNewerLocalConfig ? snapshot.activeEndpointId : data.activeEndpointId,
              activePresetId: hasNewerLocalConfig ? snapshot.activePresetId : data.activePresetId,
              applyStylePreset: hasNewerLocalConfig
                ? snapshot.applyStylePreset
                : (typeof data.applyStylePreset === 'boolean' ? data.applyStylePreset : snapshot.applyStylePreset),
              maxConcurrency: hasNewerLocalConfig ? snapshot.maxConcurrency : normalizeMaxConcurrency(data.maxConcurrency),
              waifu2xNoise: hasNewerLocalConfig || noisePending > 0 ? snapshot.waifu2xNoise : [-1, 0, 1, 2].includes(data.waifu2xNoise) ? data.waifu2xNoise : 0,
              outputDir: data.outputDir || '',
              outputDirs: data.outputDirs || [],
              defaultOutputDir: data.defaultOutputDir || '',
              defaults: hasNewerLocalConfig
                ? snapshot.defaults
                : { ...(data.defaults || snapshot.defaults), model: normalizeModelId((data.defaults || snapshot.defaults).model) },
              endpoints: data.endpoints || [],
              presets: data.presets || [],
              history: nextHistory,
              recentDrafts,
              models: normalizeModelList(data.models, snapshot.models),
            };
            update(nextState);
            saveConfigCache(snapshot);
            const latestRecent = recentDrafts[0];
            if (latestRecent && latestRecent.source === 'antigravity' && Number(latestRecent.updatedAt) > lastExternalFollowAt) {
              lastExternalFollowAt = Number(latestRecent.updatedAt);
              const cur = snapshot.sidebarDraft;
              const isClean = !cur || (!cur.prompt && !(cur.characters?.length));
              if (isClean || cur.source === 'antigravity') {
                void fetchDraft(latestRecent.id).then((res) => {
                  if (res?.draft) focusInSidebar(res.draft, snapshot.sidebarTab || 'studio');
                });
              }
            }
            return data;
          })
          .catch((err) => {
            if (requestSeq !== refreshRequestSeq) return;
            update({ loading: false, error: err instanceof Error ? err.message : String(err) });
          })
          .finally(() => {
            if (requestSeq === refreshRequestSeq) inflightLoad = null;
          });
        return inflightLoad;
      }

      async function fetchDraft(id) {
        if (!id) return null;
        try {
          const data = await apiGet(`/draft?id=${encodeURIComponent(id)}`);
          const filteredImages = Array.isArray(data.images)
            ? data.images.filter((item) => !deletedImageIds.has(item.id))
            : [];
          update({
            drafts: { ...snapshot.drafts, [id]: data.draft },
            draftImages: { ...snapshot.draftImages, [id]: filteredImages },
          });
          return data;
        } catch {
          return null;
        }
      }

      function setDraftLocal(id, draft, images) {
        const nextDrafts = id ? { ...snapshot.drafts, [id]: draft } : snapshot.drafts;
        const nextImages = id && images
          ? { ...snapshot.draftImages, [id]: images.filter((item) => !deletedImageIds.has(item.id)) }
          : snapshot.draftImages;
        update({ drafts: nextDrafts, draftImages: nextImages });
      }

      function removeImageLocal(imageId) {
        if (!imageId) return;
        cancelUpscale(imageId);
        deletedImageIds.add(imageId);
        const nextHistory = (snapshot.history || []).filter((item) => item.id !== imageId);
        const nextDraftImages = {};
        for (const [k, list] of Object.entries(snapshot.draftImages || {})) {
          nextDraftImages[k] = Array.isArray(list) ? list.filter((item) => item.id !== imageId) : list;
        }
        update({ history: nextHistory, draftImages: nextDraftImages });
      }

      function focusInSidebar(draft, tab = 'studio') {
        syncCounter += 1;
        const nextDraft = draft ? { ...draft, _syncRev: syncCounter } : snapshot.sidebarDraft;
        if (nextDraft) writeStorageJson(LS_SIDEBAR_KEY, { ...nextDraft, _syncRev: undefined });
        update({
          sidebarDraft: nextDraft,
          sidebarSyncRev: draft ? syncCounter : snapshot.sidebarSyncRev,
          sidebarTab: tab,
        });
      }

      function syncSidebarDraftQuiet(draft) {
        if (!draft) return;
        const currentRev = snapshot.sidebarDraft?._syncRev;
        const workbenchKey = snapshot.sidebarDraft?._workbenchKey || snapshot.sidebarDraft?.id || '__blank';
        const source = typeof draft.source === 'string'
          ? draft.source
          : (draft.id && draft.id === snapshot.sidebarDraft?.id ? snapshot.sidebarDraft?.source : undefined);
        const nextDraft = { ...draft, ...(source ? { source } : {}), _syncRev: currentRev, _workbenchKey: workbenchKey };
        snapshot = { ...snapshot, sidebarDraft: nextDraft };
        writeStorageJson(LS_SIDEBAR_KEY, { ...nextDraft, _syncRev: undefined });
      }

      function notifyToolSettled(callId, draftId) {
        const key = String(callId || draftId || '');
        if (!key || syncedToolCalls.has(key)) return;
        syncedToolCalls.add(key);
        if (syncedToolCalls.size > 200) {
          const first = syncedToolCalls.values().next().value;
          if (first !== undefined) syncedToolCalls.delete(first);
        }
        if (draftId) void fetchDraft(draftId);
        void refreshState(true);
      }

      function refreshIfStale(minAgeMs = 1200) {
        if (Date.now() - lastRefreshAt < minAgeMs) return;
        void refreshState(true);
      }

      function dispose() {
        disposed = true;
        for (const id of [...upscaleJobs.keys()]) cancelUpscale(id);
        destroyUpscaleWorker();
        Object.values(snapshot.inlineTasks).forEach((task) => task.abortController?.abort());
        if (persistTimer) {
          clearTimeout(persistTimer);
          persistTimer = null;
        }
      }

      return {
        getSnapshot: () => snapshot,
        subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
        refreshState,
        refreshIfStale,
        notifyToolSettled,
        fetchDraft,
        setDraftLocal,
        removeImageLocal,
        toggleImageStarLocal,
        upscaleImage,
        cancelUpscale,
        setWaifu2xNoise,
        setDeleteFile,
        recordGeneration,
        generateInline,
        addReferenceToStudio,
        focusInSidebar,
        syncSidebarDraftQuiet,
        rememberConfig,
        setShowStylePrompt,
        setPrivacyBlur,
        update,
        dispose,
      };
    }

    function useStudioBus(bus) {
      const [snap, setSnap] = useState(() => bus.getSnapshot());
      useEffect(() => {
        setSnap(bus.getSnapshot());
        const unsub = bus.subscribe(() => setSnap(bus.getSnapshot()));
        if (!bus.getSnapshot().loaded && !bus.getSnapshot().loading) {
          void bus.refreshState();
        }
        return unsub;
      }, [bus]);
      return snap;
    }

    // --- Scoped Interactive Lightbox (Zoom, Pan, Prev/Next, Delete, Style & Prompts Inspector) ---
    // Bounded workers stop admitting tasks after an error; already started tasks settle.
    async function runGenerationQueue(tasks, concurrency, signal, runTask) {
      let cursor = 0;
      let firstError = null;
      const limit = Math.min(tasks.length, Math.max(1, Math.min(10, Math.floor(Number(concurrency) || 1))));
      const worker = async () => {
        while (!signal.aborted && !firstError && cursor < tasks.length) {
          const task = tasks[cursor++];
          try { await runTask(task); }
          catch (err) { if (!firstError) firstError = err || new Error('Generation failed'); }
        }
      };
      await Promise.all(Array.from({ length: limit }, worker));
      if (firstError) throw firstError;
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    }

    async function clipboardPng(url) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (blob.type === 'image/png') return blob;
      const bitmap = await createImageBitmap(blob);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        return await new Promise((resolve, reject) => canvas.toBlob(
          (png) => png ? resolve(png) : reject(new Error('PNG conversion failed')), 'image/png'
        ));
      } finally { bitmap.close(); }
    }

    function Lightbox({ image, onClose, t, bus = null, privacyBlur = false }) {
      const rootRef = useRef(null);
      const closeBtnRef = useRef(null);
      const prevFocusRef = useRef(null);
      const dragRef = useRef(null);
      const dragMovedRef = useRef(false);
      const copyTimerRef = useRef(null);

      const normalized = useMemo(() => {
        if (!image) return null;
        if (Array.isArray(image.items)) {
          const valid = image.items.filter((x) => x && x.url);
          if (valid.length === 0) return null;
          const idx = Math.min(valid.length - 1, Math.max(0, Number(image.index) || 0));
          return { items: valid, index: idx };
        }
        return image.url ? { items: [image], index: 0 } : null;
      }, [image]);

      const [viewItems, setViewItems] = useState([]);
      const [curIndex, setCurIndex] = useState(0);
      const upscaleViewRef = useRef(null);
      upscaleViewRef.current = { image, viewItems };
      const [zoom, setZoom] = useState(1);
      const [offset, setOffset] = useState({ x: 0, y: 0 });
      const [dragging, setDragging] = useState(false);
      const [showInfo, setShowInfo] = useState(false);
      const [confirmDelete, setConfirmDelete] = useState(false);
      const [deleting, setDeleting] = useState(false);
      const [deleteErr, setDeleteErr] = useState('');
      const [copiedKey, setCopiedKey] = useState('');
      const [imageCopy, setImageCopy] = useState({ url: '', status: '', error: '' });
      const imageCopyBusyRef = useRef(false);
      const [copyingImage, setCopyingImage] = useState(false);
      const imageCopyEpochRef = useRef(0);
      useEffect(() => {
        imageCopyEpochRef.current += 1;
        setImageCopy({ url: '', status: '', error: '' });
        return () => { imageCopyEpochRef.current += 1; };
      }, [image, curIndex]);

      useEffect(() => () => {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      }, []);

      useEffect(() => {
        if (!normalized) {
          setViewItems([]);
          return;
        }
        setViewItems(normalized.items);
        setCurIndex(normalized.index);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setDragging(false);
        setConfirmDelete(false);
        setDeleteErr('');
      }, [normalized]);

      const total = viewItems.length;
      const current = total > 0 ? (viewItems[curIndex] || viewItems[0]) : null;
      const isOpen = Boolean(normalized && current);

      const resetView = () => {
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };

      const stepZoom = (delta) => {
        setZoom((z) => {
          const next = Number(Math.min(5, Math.max(0.5, z + delta)).toFixed(2));
          if (next <= 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      };

      const goPrev = () => {
        if (total <= 1) return;
        setCurIndex((i) => (i - 1 + total) % total);
        setConfirmDelete(false);
        setDeleteErr('');
        resetView();
      };

      const goNext = () => {
        if (total <= 1) return;
        setCurIndex((i) => (i + 1) % total);
        setConfirmDelete(false);
        setDeleteErr('');
        resetView();
      };

      useEffect(() => {
        if (!isOpen) return;
        prevFocusRef.current = document.activeElement;
        closeBtnRef.current?.focus();
        const onKey = (e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowLeft') {
            if (total > 1) {
              e.preventDefault();
              setCurIndex((i) => (i - 1 + total) % total);
              setConfirmDelete(false);
              setDeleteErr('');
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }
          } else if (e.key === 'ArrowRight') {
            if (total > 1) {
              e.preventDefault();
              setCurIndex((i) => (i + 1) % total);
              setConfirmDelete(false);
              setDeleteErr('');
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }
          } else if (e.key === '+' || e.key === '=') {
            e.preventDefault();
            setZoom((z) => Number(Math.min(5, z + 0.25).toFixed(2)));
          } else if (e.key === '-') {
            e.preventDefault();
            setZoom((z) => {
              const next = Number(Math.max(0.5, z - 0.25).toFixed(2));
              if (next <= 1) setOffset({ x: 0, y: 0 });
              return next;
            });
          } else if (e.key === '0') {
            e.preventDefault();
            setZoom(1);
            setOffset({ x: 0, y: 0 });
          } else if (e.key === 'i' || e.key === 'I') {
            if (!e.ctrlKey && !e.metaKey && !e.altKey) {
              e.preventDefault();
              setShowInfo((v) => !v);
            }
          }
        };
        window.addEventListener('keydown', onKey);
        const el = rootRef.current;
        const onWheelNative = (e) => {
          if (e.target && e.target.closest && e.target.closest('.nais-lightbox-info')) return;
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
          setZoom((z) => {
            const next = Number(Math.min(5, Math.max(0.5, z * factor)).toFixed(2));
            if (next <= 1) setOffset({ x: 0, y: 0 });
            return next;
          });
        };
        if (el) el.addEventListener('wheel', onWheelNative, { passive: false });
        return () => {
          window.removeEventListener('keydown', onKey);
          if (el) el.removeEventListener('wheel', onWheelNative);
          try { prevFocusRef.current?.focus?.(); } catch {}
        };
      }, [isOpen, total, onClose]);

      if (!isOpen || !current) return null;

      const handlePointerDown = (e) => {
        if (e.button !== 0 || zoom <= 1) return;
        e.stopPropagation();
        dragMovedRef.current = false;
        dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
        setDragging(true);
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      };

      const handlePointerMove = (e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMovedRef.current = true;
        setOffset({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
      };

      const handlePointerUp = (e) => {
        if (!dragRef.current) return;
        dragRef.current = null;
        setDragging(false);
        try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
      };

      const handleDoubleClick = (e) => {
        e.stopPropagation();
        if (zoom > 1.05) {
          resetView();
        } else {
          setZoom(2);
          setOffset({ x: 0, y: 0 });
        }
      };

      const handleCopyText = async (key, text) => {
        try {
          await navigator.clipboard.writeText(text || '');
          setCopiedKey(key);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
          copyTimerRef.current = setTimeout(() => setCopiedKey(''), 1500);
        } catch {}
      };

      const handleCopyImage = async () => {
        if (imageCopyBusyRef.current) return;
        const url = current.url;
        const epoch = imageCopyEpochRef.current;
        imageCopyBusyRef.current = true;
        setCopyingImage(true);
        setImageCopy({ url, status: 'copying', error: '' });
        try {
          if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
            throw new Error(t('common.copyImageUnsupported'));
          }
          // Start the clipboard write in the click gesture; supply image bytes asynchronously.
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': clipboardPng(url) })]);
          if (epoch === imageCopyEpochRef.current) setImageCopy({ url, status: 'copied', error: '' });
        } catch (err) {
          if (epoch === imageCopyEpochRef.current) setImageCopy({ url, status: 'error', error: `${t('common.copyImageFailed')}: ${err?.message || err}` });
        } finally {
          imageCopyBusyRef.current = false;
          setCopyingImage(false);
        }
      };

      const canDelete = Boolean(current.id && !current.isCover);
      const hasPromptInfo = Boolean(
        !current.isCover &&
        (current.prompt || current.finalPrompt || current.negativePrompt || current.finalNegative || current.presetName || current.params)
      );

      const handleDeleteCurrent = async () => {
        if (!canDelete || deleting) return;
        if (!confirmDelete) {
          setConfirmDelete(true);
          return;
        }
        setDeleting(true);
        setDeleteErr('');
        const targetId = current.id;
        try {
          await apiPost('/gallery/delete', { id: targetId, deleteFile: bus?.getSnapshot().deleteFile ?? false });
          if (bus) {
            bus.removeImageLocal(targetId);
            void bus.refreshState(true);
          }
          const nextItems = viewItems.filter((item) => item.id !== targetId);
          setConfirmDelete(false);
          if (nextItems.length === 0) {
            onClose();
          } else {
            setViewItems(nextItems);
            setCurIndex((i) => Math.min(i, nextItems.length - 1));
            resetView();
          }
        } catch (err) {
          setDeleteErr(err instanceof Error ? err.message : String(err));
          setConfirmDelete(false);
        } finally {
          setDeleting(false);
        }
      };

      const styleName = current.presetName
        || (current.presetId && current.presetId !== 'none' ? current.presetId : '')
        || t('common.noStylePreset');
      const styleApplied = current.applyStylePreset !== false && current.presetId && current.presetId !== 'none';
      const rawPrompt = current.prompt || '';
      const finalPrompt = current.finalPrompt || '';
      const showMergedPos = Boolean(finalPrompt && finalPrompt.trim() !== rawPrompt.trim());
      const rawNeg = current.negativePrompt || '';
      const finalNeg = current.finalNegative || '';
      const showMergedNeg = Boolean(finalNeg && finalNeg.trim() !== rawNeg.trim());
      const chars = Array.isArray(current.characters) ? current.characters.filter((c) => c && (c.prompt || c.uc)) : [];

      const metaLabel = current.seed !== undefined && current.seed !== null
        ? `Seed ${current.seed} · ${current.params?.width || ''}×${current.params?.height || ''}${current.endpointName ? ` · ${current.endpointName}` : ''}`
        : (current.title || current.fileName || t('presets.cover'));
      const downloadHref = current.isCover ? current.url : `${current.url}&download=1`;

      return h('div', {
        ref: rootRef,
        className: 'nais-lightbox',
        'data-privacy': privacyBlur ? 'true' : 'false',
        role: 'dialog',
        'aria-modal': true,
        'aria-label': t('common.lightboxLabel'),
        onClick: () => {
          if (dragMovedRef.current) {
            dragMovedRef.current = false;
            return;
          }
          onClose();
        },
      },
        h('div', { className: 'nais-lightbox-main' },
          h('div', { className: 'nais-lightbox-stage' },
            total > 1
              ? h('button', {
                  type: 'button',
                  className: 'nais-lightbox-nav nais-lightbox-nav-prev',
                  title: t('common.prev'),
                  'aria-label': t('common.prev'),
                  onClick: (e) => { e.stopPropagation(); goPrev(); },
                }, h(Icon, { size: 20 }, h('path', { d: 'M15 18l-6-6 6-6' })))
              : null,
            total > 1
              ? h('button', {
                  type: 'button',
                  className: 'nais-lightbox-nav nais-lightbox-nav-next',
                  title: t('common.next'),
                  'aria-label': t('common.next'),
                  onClick: (e) => { e.stopPropagation(); goNext(); },
                }, h(Icon, { size: 20 }, h('path', { d: 'M9 18l6-6-6-6' })))
              : null,
            h('img', {
              className: 'nais-lightbox-img',
              'data-dragging': dragging ? 'true' : 'false',
              src: current.url,
              alt: current.title || current.fileName || 'Generated image',
              draggable: false,
              style: {
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
              },
              onClick: (e) => e.stopPropagation(),
              onDoubleClick: handleDoubleClick,
              onPointerDown: handlePointerDown,
              onPointerMove: handlePointerMove,
              onPointerUp: handlePointerUp,
              onPointerCancel: handlePointerUp,
            })
          ),
          showInfo && hasPromptInfo
            ? h('aside', {
                className: 'nais-lightbox-info',
                onClick: (e) => e.stopPropagation(),
              },
                h('div', { className: 'nais-row-between' },
                  h('strong', { style: { fontSize: '13.5px' } }, current.title || current.fileName || t('card.defaultTitle')),
                  h('button', {
                    type: 'button',
                    className: 'nais-btn nais-btn-ghost nais-btn-sm',
                    onClick: () => setShowInfo(false),
                  }, t('common.hidePrompts'))
                ),
                // Style preset & parameters summary
                h('div', { className: 'nais-section', style: { gap: '5px' } },
                  h('div', { className: 'nais-row', style: { gap: '6px' } },
                    h('span', { className: 'nais-label' }, h(PaletteIcon, { size: 12 }), t('common.stylePreset')),
                    h('span', { className: `nais-badge ${styleApplied ? 'nais-badge-accent' : ''}` }, styleName)
                  ),
                  current.params
                    ? h('div', { className: 'nais-row', style: { gap: '5px' } },
                        current.params.model ? h('span', { className: 'nais-badge' }, current.params.model) : null,
                        current.params.width && current.params.height ? h('span', { className: 'nais-badge' }, `${current.params.width}×${current.params.height}`) : null,
                        current.params.steps ? h('span', { className: 'nais-badge' }, `Steps ${current.params.steps}`) : null,
                        current.params.scale !== undefined ? h('span', { className: 'nais-badge' }, `CFG ${current.params.scale}`) : null,
                        current.params.sampler ? h('span', { className: 'nais-badge' }, SAMPLERS.find((s) => s.id === current.params.sampler)?.label || current.params.sampler) : null,
                        current.seed !== undefined ? h('span', { className: 'nais-badge' }, `Seed ${current.seed}`) : null
                      )
                    : null
                ),
                // Positive prompt
                h('div', { className: 'nais-section', style: { gap: '4px' } },
                  h('div', { className: 'nais-row-between' },
                    h('span', { className: 'nais-label' }, t('common.positivePrompt')),
                    h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-ghost nais-btn-sm',
                      onClick: () => void handleCopyText('pos', rawPrompt || finalPrompt),
                    }, copiedKey === 'pos' ? t('common.copied') : t('common.copy'))
                  ),
                  h('div', { className: 'nais-lightbox-prompt-box' }, rawPrompt || t('common.empty'))
                ),
                // Merged positive prompt (with style tags)
                showMergedPos
                  ? h('div', { className: 'nais-section', style: { gap: '4px' } },
                      h('div', { className: 'nais-row-between' },
                        h('span', { className: 'nais-label' }, t('common.finalPositive')),
                        h('button', {
                          type: 'button',
                          className: 'nais-btn nais-btn-ghost nais-btn-sm',
                          onClick: () => void handleCopyText('fpos', finalPrompt),
                        }, copiedKey === 'fpos' ? t('common.copied') : t('common.copy'))
                      ),
                      h('div', { className: 'nais-lightbox-prompt-box' }, finalPrompt)
                    )
                  : null,
                // Multi-character prompts
                chars.length > 0
                  ? h('div', { className: 'nais-section', style: { gap: '5px' } },
                      h('span', { className: 'nais-label' }, h(UsersIcon, { size: 12 }), `${t('common.characters')} (${chars.length})`),
                      chars.map((ch, i) => h('div', { key: ch.id || i, className: 'nais-lightbox-prompt-box' },
                        h('div', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)', marginBottom: '2px' } },
                          `C${i + 1}${ch.label ? ` · ${ch.label}` : ''}`
                        ),
                        ch.prompt ? h('div', null, ch.prompt) : null,
                        ch.uc ? h('div', { style: { marginTop: '4px', opacity: 0.78 } }, `UC: ${ch.uc}`) : null
                      ))
                    )
                  : null,
                // Negative prompt
                h('div', { className: 'nais-section', style: { gap: '4px' } },
                  h('div', { className: 'nais-row-between' },
                    h('span', { className: 'nais-label' }, t('common.negativePrompt')),
                    h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-ghost nais-btn-sm',
                      onClick: () => void handleCopyText('neg', rawNeg || finalNeg),
                    }, copiedKey === 'neg' ? t('common.copied') : t('common.copy'))
                  ),
                  h('div', { className: 'nais-lightbox-prompt-box' }, rawNeg || t('common.empty'))
                ),
                // Merged negative prompt (if style appended extra UC)
                showMergedNeg
                  ? h('div', { className: 'nais-section', style: { gap: '4px' } },
                      h('div', { className: 'nais-row-between' },
                        h('span', { className: 'nais-label' }, t('common.finalNegative')),
                        h('button', {
                          type: 'button',
                          className: 'nais-btn nais-btn-ghost nais-btn-sm',
                          onClick: () => void handleCopyText('fneg', finalNeg),
                        }, copiedKey === 'fneg' ? t('common.copied') : t('common.copy'))
                      ),
                      h('div', { className: 'nais-lightbox-prompt-box' }, finalNeg)
                    )
                  : null,
                deleteErr ? h('div', { className: 'nais-error', role: 'alert' }, deleteErr) : null
              )
            : null
        ),
        deleteErr && !showInfo ? h('div', { className: 'nais-error', role: 'alert', onClick: (e) => e.stopPropagation() }, deleteErr) : null,
        imageCopy.url === current.url && imageCopy.error
          ? h('div', { className: 'nais-error', role: 'alert', onClick: (e) => e.stopPropagation() }, imageCopy.error) : null,
        h('div', {
          className: 'nais-row nais-lightbox-bar',
          onClick: (e) => e.stopPropagation(),
        },
          total > 1
            ? h('span', { className: 'nais-lightbox-counter' }, `${curIndex + 1} / ${total}`)
            : null,
          hasPromptInfo
            ? h('span', { className: 'nais-lightbox-style-pill' }, h(PaletteIcon, { size: 11 }), styleName)
            : null,
          h('span', null, metaLabel),
          current.id && !current.isCover ? h('button', { type: 'button', className: 'nais-btn nais-btn-sm', title: t('gallery.revealFileTip'), onClick: async () => {
            try { await apiPost('/open-folder', { imageId: current.id }); }
            catch (err) { setDeleteErr(String(err?.message || err)); }
          } }, t('gallery.revealFile')) : null,
          h('div', { className: 'nais-lightbox-zoom-group' },
            h('button', {
              type: 'button',
              className: 'nais-lightbox-zbtn',
              title: t('common.zoomOut'),
              'aria-label': t('common.zoomOut'),
              onClick: () => stepZoom(-0.25),
            }, '−'),
            h('button', {
              type: 'button',
              className: 'nais-lightbox-zbtn',
              title: t('common.zoomReset'),
              'aria-label': t('common.zoomReset'),
              onClick: resetView,
            }, `${Math.round(zoom * 100)}%`),
            h('button', {
              type: 'button',
              className: 'nais-lightbox-zbtn',
              title: t('common.zoomIn'),
              'aria-label': t('common.zoomIn'),
              onClick: () => stepZoom(0.25),
            }, '+')
          ),
          hasPromptInfo
            ? h('button', {
                type: 'button',
                className: `nais-btn nais-btn-sm${showInfo ? ' nais-btn-primary' : ''}`,
                onClick: () => setShowInfo((v) => !v),
              }, showInfo ? t('common.hidePrompts') : t('common.showPrompts'))
            : null,
          h('button', {
            type: 'button', className: 'nais-btn nais-btn-sm',
            disabled: copyingImage,
            onClick: () => void handleCopyImage(),
            'aria-live': 'polite',
          }, imageCopy.url === current.url && imageCopy.status === 'copied' ? t('common.copied')
            : copyingImage ? t('common.copyingImage') : t('common.copyImage')),
          h('a', {
            href: downloadHref,
            download: current.fileName || 'novelai.png',
            className: 'nais-btn nais-btn-sm',
            style: { textDecoration: 'none' },
          }, h(DownloadIcon, { size: 12 }), t('card.download')),
          bus ? h(UpscaleButton, { bus, item: current, t, onError: setDeleteErr, onUpscaled: (newImg) => {
            const latest = upscaleViewRef.current;
            if (latest.image !== image) return;
            const sourceIndex = latest.viewItems.findIndex((img) => img.id === current.id);
            if (sourceIndex < 0) return;
            const next = latest.viewItems.filter((img) => img.id !== newImg.id);
            next.splice(sourceIndex + 1, 0, newImg);
            setViewItems(next); setCurIndex(sourceIndex + 1); resetView();
          } }) : null,
          bus && canDelete ? h(StarButton, { bus, item: current, t, onError: setDeleteErr }) : null,
          canDelete
            ? h('button', {
                type: 'button',
                className: 'nais-btn nais-btn-sm nais-btn-danger',
                disabled: deleting,
                onBlur: () => { if (confirmDelete) setConfirmDelete(false); },
                onClick: () => void handleDeleteCurrent(),
              }, confirmDelete ? t('common.confirmDelete') : t('common.delete'))
            : null,
          h('button', { ref: closeBtnRef, type: 'button', className: 'nais-btn nais-btn-sm', onClick: onClose }, t('common.close'))
        )
      );
    }

    const CUSTOM_MODEL_SENTINEL = '__custom__';

    function ModelSelector({ models, value, onChange, t, inline = false, allowInherit = false }) {
      const isKnown = models.some((m) => m.id === value);
      const [customMode, setCustomMode] = useState(() => Boolean(value && !isKnown));

      useEffect(() => {
        if (value && models.some((m) => m.id === value)) {
          setCustomMode(false);
        } else if (value) {
          setCustomMode(true);
        }
      }, [value, models]);

      const selectValue = customMode || (value && !isKnown) ? CUSTOM_MODEL_SENTINEL : (value || (allowInherit ? '' : models[0]?.id) || '');

      return h('div', { className: inline ? 'nais-row' : 'nais-section', style: inline ? { gap: '6px' } : { gap: '4px' } },
        h('select', {
          className: inline ? 'nais-select nais-select-inline' : 'nais-select',
          value: selectValue,
          title: t('card.model'),
          'aria-label': t('card.model'),
          onChange: (e) => {
            const next = e.target.value;
            if (next === CUSTOM_MODEL_SENTINEL) {
              setCustomMode(true);
            } else {
              setCustomMode(false);
              onChange(next);
            }
          },
        },
          allowInherit ? h('option', { value: '' }, t('presets.inheritModel')) : null,
          models.map((m) => h('option', { key: m.id, value: m.id }, m.label)),
          h('option', { value: CUSTOM_MODEL_SENTINEL }, t('card.customModel'))
        ),
        selectValue === CUSTOM_MODEL_SENTINEL
          ? h('input', {
              type: 'text',
              className: 'nais-input',
              style: inline ? { width: '195px', height: '29px', padding: '4px 8px', fontSize: '12px' } : undefined,
              value: value || '',
              placeholder: t('card.customModelPlaceholder'),
              onChange: (e) => onChange(e.target.value),
            })
          : null
      );
    }

    function ReferencePanel({ bus, t, img2img, preciseRefs, onImg2img, onPreciseRefs, params, patchParams, onError }) {
      const snap = useStudioBus(bus);
      const isV5 = isV5Model(params.model);
      const isV5Medium = isV5MediumModel(params.model);
      const activeCount = (img2img?.enabled ? 1 : 0) + preciseRefs.filter((r) => r.enabled !== false).length;
      const [expanded, setExpanded] = useState(Boolean(img2img?.enabled || preciseRefs.length));
      const [picker, setPicker] = useState('');
      const [pickCount, setPickCount] = useState(60);
      const [busy, setBusy] = useState(false);
      const inputRef = useRef(null);
      const uploadKind = useRef('precise');
      useEffect(() => { if (img2img?.enabled || preciseRefs.length) setExpanded(true); }, [img2img?.enabled, preciseRefs.length]);
      const saveRef = async (body, kind, name) => {
        setBusy(true);
        try {
          const result = await apiPost('/refs/save', body);
          const ref = { id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, enabled: true, refId: result.refId, name: name || '', mode: 'character', strength: kind === 'img2img' ? .65 : 1, noise: 0, fidelity: 1, preferSameOutfit: false };
          if (kind === 'img2img') onImg2img(ref);
          else onPreciseRefs((prev) => [...prev, ref]);
          setPicker(''); setExpanded(true);
        } catch (err) { onError(String(err?.message || err)); }
        finally { setBusy(false); }
      };
      const updateRef = (id, patch) => onPreciseRefs((prev) => prev.map((ref) => ref.id === id ? { ...ref, ...patch } : ref));
      const slider = (label, value, min, max, step, onChange) => h('div', { className: 'nais-section', style: { gap: '2px' } },
        h('div', { className: 'nais-row-between' }, h('span', { className: 'nais-muted' }, label),
          h('input', { type: 'number', className: 'nais-val-input', 'aria-label': label, min, max, step, value, onChange: (e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || 0))) })),
        h('input', { type: 'range', className: 'nais-range', 'aria-label': label, min, max, step, value, onChange: (e) => onChange(Number(e.target.value)) }));
      const uploadActions = (kind) => h('div', { className: 'nais-row' },
        h('button', { type: 'button', className: 'nais-btn nais-btn-sm', disabled: busy, onClick: () => { uploadKind.current = kind; inputRef.current?.click(); } }, t('refs.upload')),
        h('button', { type: 'button', className: 'nais-btn nais-btn-sm', disabled: busy, onClick: () => { setPickCount(60); setPicker((value) => value === kind ? '' : kind); } }, t('refs.pick')));
      const matchAspect = async () => {
        try {
          const image = await loadImageElement(referenceSource(img2img));
          const ratio = image.naturalWidth / image.naturalHeight;
          const closest = SIZE_PRESETS.reduce((a, b) => Math.abs(Math.log(b.w / b.h / ratio)) < Math.abs(Math.log(a.w / a.h / ratio)) ? b : a);
          if (Math.abs(Math.log(closest.w / closest.h / ratio)) < .12) patchParams({ width: closest.w, height: closest.h });
          else {
            const w = Math.max(64, Math.min(2048, Math.round(Math.sqrt(1048576 * ratio) / 64) * 64));
            const ht = Math.max(64, Math.min(2048, Math.round(w / ratio / 64) * 64));
            patchParams({ width: w, height: ht });
          }
        } catch (err) { onError(String(err?.message || err)); }
      };
      return h('div', { className: 'nais-panel' },
        h('button', { type: 'button', className: 'nais-details-btn', 'aria-expanded': expanded, onClick: () => setExpanded((v) => !v) }, `${expanded ? '▾' : '▸'} ${t('refs.title')} `, h('span', { className: 'nais-badge' }, activeCount)),
        h('input', { type: 'file', accept: 'image/*', ref: inputRef, style: { display: 'none' }, onChange: async (e) => {
          const file = e.target.files?.[0], kind = uploadKind.current; e.target.value = '';
          if (!file) return;
          setBusy(true);
          try { await saveRef({ dataUrl: await readImageFile(file) }, kind, file.name); }
          catch (err) { onError(String(err?.message || err)); }
          finally { setBusy(false); }
        } }),
        expanded ? h(React.Fragment, null,
          h('div', { className: 'nais-row-between' }, h('span', { className: 'nais-label' }, t('refs.precise')), uploadActions('precise')),
          preciseRefs.map((ref, index) => {
            const mode = !isV5 && ref.mode === 'costume' ? 'character' : ref.mode || 'character';
            return h('div', { className: 'nais-ref-card', key: ref.id || index },
              h('img', { className: 'nais-ref-thumb', src: ref.refId ? `${API_BASE}/ref-image?id=${encodeURIComponent(ref.refId)}` : ref.url, alt: ref.name || t('refs.precise') }),
              h('div', { className: 'nais-ref-fields' },
                h('div', { className: 'nais-row-between' }, h('span', { className: 'nais-muted' }, ref.name || `${t('refs.precise')} ${index + 1}`),
                  h(ToggleSwitch, { checked: ref.enabled !== false, label: t('refs.enabled'), onChange: (v) => updateRef(ref.id, { enabled: v }) }),
                  h('button', { type: 'button', className: 'nais-btn nais-btn-sm nais-btn-danger', onClick: () => onPreciseRefs((prev) => prev.filter((r) => r.id !== ref.id)) }, t('card.remove'))),
                h('select', { className: 'nais-select', value: mode, 'aria-label': t('refs.precise'), onChange: (e) => updateRef(ref.id, { mode: e.target.value, preferSameOutfit: e.target.value === 'character&style' }) },
                  ['character', 'character&style', 'style', ...(isV5 ? ['costume'] : [])].map((value) => h('option', { key: value, value }, t(`refs.${value}`)))),
                isV5 && (mode === 'character' || mode === 'character&style') ? h(ToggleSwitch, { checked: ref.preferSameOutfit ?? mode === 'character&style', label: t('refs.sameOutfit'), onChange: (v) => updateRef(ref.id, { preferSameOutfit: v }) }) : null,
                slider(t('refs.strength'), Math.min(isV5 ? 5 : 1, ref.strength ?? 1), 0, isV5 ? 5 : 1, isV5 ? .1 : .05, (v) => updateRef(ref.id, { strength: v })),
                !isV5 ? slider(t('refs.fidelity'), ref.fidelity ?? 1, 0, 1, .05, (v) => updateRef(ref.id, { fidelity: v })) : null
              ));
          }),
          isV5Medium && preciseRefs.some((ref) => ref.enabled !== false) ? h('div', { className: 'nais-info-strip' }, t('refs.mediumHint')) : null,
          h('div', { className: 'nais-row-between', style: { borderTop: '1px solid var(--dsw-alias-border-l2)', paddingTop: '10px' } }, h('span', { className: 'nais-label' }, t('refs.img2img')), uploadActions('img2img')),
          img2img ? h('div', { className: 'nais-ref-card' },
            h('img', { className: 'nais-ref-thumb', src: img2img.refId ? `${API_BASE}/ref-image?id=${encodeURIComponent(img2img.refId)}` : img2img.url, alt: img2img.name || t('refs.img2img') }),
            h('div', { className: 'nais-ref-fields' },
              h('div', { className: 'nais-row-between' }, h(ToggleSwitch, { checked: img2img.enabled !== false, label: t('refs.enabled'), onChange: (v) => onImg2img((prev) => ({ ...prev, enabled: v })) }),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => void matchAspect() }, t('refs.matchAspect')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-danger nais-btn-sm', onClick: () => onImg2img(null) }, t('settings.clearToken'))),
              slider(t('refs.redrawStrength'), img2img.strength ?? .65, .01, .99, .01, (v) => onImg2img((prev) => ({ ...prev, strength: v }))),
              slider(t('refs.noise'), img2img.noise ?? 0, 0, .99, .01, (v) => onImg2img((prev) => ({ ...prev, noise: v })))
            )) : null,
          picker ? h('div', { className: 'nais-section' },
            h('div', { className: 'nais-row-between' }, h('span', { className: 'nais-muted' }, t(picker === 'img2img' ? 'refs.img2img' : 'refs.precise')),
              h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => setPicker('') }, t('common.close'))),
            h('div', { className: 'nais-ref-picker' }, snap.history.slice(0, pickCount).map((image) => h('button', { type: 'button', className: 'nais-img-btn', key: image.id, disabled: busy, title: image.title || image.fileName, onClick: () => void saveRef({ imageId: image.id }, picker, image.title || image.fileName) }, h('img', { src: image.url, alt: image.title || image.fileName || t('refs.pick'), loading: 'lazy' })))),
            !snap.history.length ? h('span', { className: 'nais-muted' }, t('gallery.empty')) : null,
            snap.history.length > pickCount ? h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => setPickCount((n) => n + 60) }, `${t('gallery.more')} ${snap.history.length - pickCount} ${t('gallery.remainingUnit')}`) : null
          ) : null
        ) : null
      );
    }

    function buildPresetFallbackCovers(history) {
      const map = {};
      const list = history || [];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const item = list[i];
        if (item?.presetId && item.presetId !== 'none' && !map[item.presetId]) {
          map[item.presetId] = item;
        }
      }
      return map;
    }

    function resolvePresetCoverUrl(preset, fallbackCovers) {
      if (!preset || preset.id === 'none') return '';
      if (preset.coverUrl) return preset.coverUrl;
      if (preset.coverCleared) return '';
      return fallbackCovers?.[preset.id]?.url || '';
    }

    function buildPresetCoverLightbox(presets, fallbackCovers, targetPresetId) {
      const coverList = (presets || [])
        .filter((preset) => preset.id !== 'none')
        .map((preset) => {
          const fallback = preset.coverCleared ? null : fallbackCovers?.[preset.id];
          if (preset.coverUrl) return { _presetId: preset.id, url: preset.coverUrl, title: preset.name, fileName: `${preset.name}.png`, isCover: true };
          if (fallback?.url) return { ...fallback, _presetId: preset.id, title: preset.name, isCover: true };
          return null;
        })
        .filter(Boolean);
      const index = coverList.findIndex((cover) => cover._presetId === targetPresetId);
      return { items: coverList, index: index >= 0 ? index : 0 };
    }

    function reorderPresetList(presets, fromId, toId) {
      if (!Array.isArray(presets) || !fromId || !toId || fromId === toId) return presets;
      const fromIdx = presets.findIndex((p) => p.id === fromId);
      const toIdx = presets.findIndex((p) => p.id === toId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return presets;
      const next = presets.slice();
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    }

    function StylePresetPicker({ presets = [], history = [], presetId, applyStylePreset = true, onSelect, onOpenLightbox = null, t }) {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef(null);
      const popoverRef = useRef(null);

      const fallbackCovers = useMemo(() => buildPresetFallbackCovers(history), [history]);
      const currentPreset = useMemo(
        () => presets.find((p) => p.id === presetId) || presets[0] || null,
        [presets, presetId]
      );
      const currentCoverUrl = resolvePresetCoverUrl(currentPreset, fallbackCovers);

      useEffect(() => {
        if (!open) return;
        const handleDown = (e) => {
          if (popoverRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
          if (e.target?.closest?.('.nais-lightbox-backdrop')) return;
          setOpen(false);
        };
        const handleKey = (e) => {
          if (e.key !== 'Escape') return;
          if (typeof document !== 'undefined' && document.querySelector('.nais-lightbox-backdrop')) return;
          setOpen(false);
        };
        document.addEventListener('mousedown', handleDown);
        document.addEventListener('keydown', handleKey);
        return () => {
          document.removeEventListener('mousedown', handleDown);
          document.removeEventListener('keydown', handleKey);
        };
      }, [open]);

      return h('div', { className: 'nais-style-picker' },
        h('button', {
          type: 'button',
          ref: triggerRef,
          className: 'nais-style-trigger',
          'data-open': open ? 'true' : 'false',
          'data-paused': (!applyStylePreset && currentPreset && currentPreset.id !== 'none') ? 'true' : 'false',
          'aria-expanded': open,
          'aria-haspopup': 'listbox',
          'aria-label': t('card.selectStyle'),
          title: currentPreset?.description || currentPreset?.name || t('card.selectStyle'),
          onClick: () => setOpen((v) => !v),
        },
          h('span', { className: 'nais-style-trigger-thumb' },
            currentCoverUrl
              ? h('img', { src: currentCoverUrl, alt: currentPreset?.name || '' })
              : h(PaletteIcon, { size: 15 })
          ),
          h('span', { className: 'nais-style-trigger-meta' },
            h('span', { className: 'nais-style-trigger-name' }, currentPreset?.name || t('common.noStylePreset')),
            currentPreset?.description
              ? h('span', { className: 'nais-style-trigger-desc' }, currentPreset.description)
              : null
          ),
          h('span', { className: 'nais-style-trigger-caret', 'aria-hidden': true }, open ? '▴' : '▾')
        ),
        open
          ? h('div', {
              className: 'nais-style-popover',
              ref: popoverRef,
              role: 'listbox',
              'aria-label': t('card.styleLabel'),
            },
              h('div', { className: 'nais-style-grid' },
                presets.map((p) => {
                  const active = presetId === p.id;
                  const coverUrl = resolvePresetCoverUrl(p, fallbackCovers);
                  return h('div', {
                    key: p.id,
                    className: 'nais-style-option',
                    'data-active': active ? 'true' : 'false',
                  },
                    h('button', {
                      type: 'button',
                      role: 'option',
                      'aria-selected': active,
                      className: 'nais-style-option-btn',
                      title: p.description ? `${p.name} — ${p.description}` : p.name,
                      onClick: () => {
                        onSelect(p);
                        setOpen(false);
                      },
                    },
                      h('div', { className: 'nais-style-option-thumb' },
                        coverUrl
                          ? h('img', { src: coverUrl, alt: p.name, loading: 'lazy' })
                          : h('div', { className: 'nais-style-option-placeholder' }, h(PaletteIcon, { size: 18 })),
                        active ? h('span', { className: 'nais-style-option-check', 'aria-hidden': true }, '✓') : null
                      ),
                      h('div', { className: 'nais-style-option-name' }, p.name)
                    ),
                    coverUrl && onOpenLightbox
                      ? h('button', {
                          type: 'button',
                          className: 'nais-style-option-zoom',
                          title: t('card.zoomImage'),
                          'aria-label': `${p.name} - ${t('card.zoomImage')}`,
                          onClick: (e) => {
                            e.stopPropagation();
                            onOpenLightbox(buildPresetCoverLightbox(presets, fallbackCovers, p.id));
                          },
                        }, h(ZoomIcon, { size: 12 }))
                      : null
                  );
                })
              )
            )
          : null
      );
    }

    function cloneGenerationSnapshot(draftPayload, img2img, preciseRefs, overrideParams = null) {
      const effectiveParams = overrideParams
        ? { ...(draftPayload.params || {}), ...overrideParams }
        : { ...(draftPayload.params || {}) };
      return {
        draftPayload: {
          ...draftPayload,
          characters: Array.isArray(draftPayload.characters)
            ? draftPayload.characters.map((c) => ({ ...c, center: c?.center ? { ...c.center } : undefined }))
            : [],
          params: effectiveParams,
        },
        img2img: img2img ? { ...img2img } : null,
        preciseRefs: Array.isArray(preciseRefs) ? preciseRefs.map((r) => (r ? { ...r } : r)) : [],
        params: effectiveParams,
      };
    }

    // --- Reusable Prompt + Style + Endpoint + Parameter Editor + Live Canvas ---
    function PromptWorkbench({
      bus,
      t,
      openSidebar,
      initialDraft,
      initialImages = [],
      mode = 'inline',
      isActive = true,
      onDraftSaved = null,
      collapsedDefault = false,
      onOpenLightbox = null,
    }) {
      const snap = useStudioBus(bus);
      const [collapsed, setCollapsed] = useState(collapsedDefault);
      const [draftId, setDraftId] = useState(initialDraft.id || '');
      const [title, setTitle] = useState(initialDraft.title || '');
      const [prompt, setPrompt] = useState(initialDraft.prompt || '');
      const [negativePrompt, setNegativePrompt] = useState(initialDraft.negativePrompt || '');
      const [characters, setCharacters] = useState(() => Array.isArray(initialDraft.characters) ? initialDraft.characters : []);
      const [img2img, setImg2img] = useState(initialDraft.img2img || null);
      const [preciseRefs, setPreciseRefs] = useState(initialDraft.preciseRefs || []);
      const [importingPng, setImportingPng] = useState(false);
      const pngInputRef = useRef(null);
      const [showCoordPopover, setShowCoordPopover] = useState(false);
      const coordBtnRef = useRef(null);
      const coordPopoverRef = useRef(null);
      const [presetId, setPresetId] = useState(initialDraft.presetId || snap.activePresetId || 'none');
      const [applyStylePreset, setApplyStylePreset] = useState(
        typeof initialDraft.applyStylePreset === 'boolean' ? initialDraft.applyStylePreset : snap.applyStylePreset !== false
      );
      const [endpointId, setEndpointId] = useState(initialDraft.endpointId || snap.activeEndpointId || 'official');
      const [params, setParams] = useState(() => ({
        ...snap.defaults,
        ...(initialDraft.params || {}),
        model: normalizeModelId((initialDraft.params || {}).model || snap.defaults.model),
      }));
      const [showChars, setShowChars] = useState(() => Array.isArray(initialDraft.characters) && initialDraft.characters.length > 0);
      const [showNeg, setShowNeg] = useState(false);
      const [showParams, setShowParams] = useState(mode === 'sidebar');
      const [showFinal, setShowFinal] = useState(false);

      const [images, setImages] = useState(initialImages);
      const [selectedPreviewId, setSelectedPreviewId] = useState(null);
      const [generationTasks, setGenerationTasks] = useState([]);
      const [batchCount, setBatchCount] = useState(1);
      const [deletePendingId, setDeletePendingId] = useState('');
      const [deletingImage, setDeletingImage] = useState(false);
      const [generating, setGenerating] = useState(false);
      const [nowTick, setNowTick] = useState(() => Date.now());
      const [saving, setSaving] = useState(false);
      const [savedTip, setSavedTip] = useState(false);
      const [coverTip, setCoverTip] = useState(false);
      const [noticeMsg, setNoticeMsg] = useState('');
      const [errorMsg, setErrorMsg] = useState('');
      const [localLightbox, setLocalLightbox] = useState(null);

      const activeBatchesRef = useRef(new Map());
      const serverDraftIdRef = useRef(initialDraft.id || '');
      const pendingDraftSaveRef = useRef(null);
      const taskSeqRef = useRef(0);
      const draftEpochRef = useRef(0);
      const savedTimerRef = useRef(null);
      const coverTimerRef = useRef(null);
      const hydratedIdRef = useRef(initialDraft.id || '');
      const hydratedRevRef = useRef(`${initialDraft.id || ''}:${initialDraft._syncRev || initialDraft.updatedAt || 0}`);
      const serverConfigAppliedRef = useRef(snap.loaded);
      const dirtyRef = useRef(false);

      const abortAllBatches = () => {
        for (const controller of activeBatchesRef.current.values()) {
          try { controller.abort(); } catch {}
        }
        activeBatchesRef.current.clear();
      };

      useEffect(() => () => {
        abortAllBatches();
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        if (coverTimerRef.current) clearTimeout(coverTimerRef.current);
      }, []);

      useEffect(() => {
        const nextId = initialDraft.id || '';
        const nextRev = `${nextId}:${initialDraft._syncRev || initialDraft.updatedAt || 0}`;
        const idChanged = nextId !== hydratedIdRef.current;
        const explicitSidebarSync = mode === 'sidebar' && initialDraft._syncRev && nextRev !== hydratedRevRef.current;
        const serverHydrated = !dirtyRef.current && nextRev !== hydratedRevRef.current;

        // Reopening an active card must not rehydrate/abort its running queue.
        if (activeBatchesRef.current.size > 0 && !idChanged) return;

        if (idChanged || explicitSidebarSync || serverHydrated) {
          if (idChanged) {
            draftEpochRef.current += 1;
            abortAllBatches();
            pendingDraftSaveRef.current = null;
            serverDraftIdRef.current = nextId;
            taskSeqRef.current = 0;
            setGenerating(false);
            setGenerationTasks([]);
          }
          hydratedIdRef.current = nextId;
          hydratedRevRef.current = nextRev;
          dirtyRef.current = false;
          setDraftId(nextId);
          setTitle(initialDraft.title || '');
          setPrompt(initialDraft.prompt || '');
          setNegativePrompt(initialDraft.negativePrompt || '');
          setCharacters(Array.isArray(initialDraft.characters) ? initialDraft.characters : []);
          setImg2img(initialDraft.img2img || null);
          setPreciseRefs(initialDraft.preciseRefs || []);
          setShowChars(Array.isArray(initialDraft.characters) && initialDraft.characters.length > 0);
          setPresetId(initialDraft.presetId || snap.activePresetId || 'none');
          setApplyStylePreset(
            typeof initialDraft.applyStylePreset === 'boolean' ? initialDraft.applyStylePreset : snap.applyStylePreset !== false
          );
          setEndpointId(initialDraft.endpointId || snap.activeEndpointId || 'official');
          setParams({
            ...snap.defaults,
            ...(initialDraft.params || {}),
            model: normalizeModelId((initialDraft.params || {}).model || snap.defaults.model),
          });
          if (initialImages && initialImages.length > 0) {
            setImages(initialImages);
            if (idChanged) setSelectedPreviewId(null);
          } else if (idChanged) {
            setImages([]);
            setSelectedPreviewId(null);
          }
          setErrorMsg('');
          setNoticeMsg('');
        } else if (initialImages && initialImages.length !== images.length) {
          setImages(initialImages);
          // Selection is keyed by image ID, so inserting/removing thumbnails does not change the viewed image.
        }
      }, [initialDraft.id, initialDraft._syncRev, initialDraft.updatedAt, initialImages.length, generating]);

      // Keep local preview images in sync if an image was deleted from Lightbox / Gallery
      useEffect(() => {
        if (!snap.loaded || images.length === 0) return;
        const alive = new Set((snap.history || []).map((item) => item.id));
        const byId = new Map(snap.history.map((img) => [img.id, img]));
        const filtered = images.filter((img) => !img?.id || alive.has(img.id)).map((img) => byId.get(img.id) || img);
        if (filtered.length !== images.length || filtered.some((img, i) => img !== images[i])) {
          setImages(filtered);
          // A removed selection falls back to the nearest available preview.
        }
      }, [snap.loaded, snap.history]);

      useEffect(() => {
        if (!snap.loaded) return;
        if (!serverConfigAppliedRef.current) {
          serverConfigAppliedRef.current = true;
          if (!dirtyRef.current) {
            if (!initialDraft.presetId) setPresetId(snap.activePresetId || 'none');
            if (typeof initialDraft.applyStylePreset !== 'boolean') setApplyStylePreset(snap.applyStylePreset !== false);
            if (!initialDraft.endpointId) setEndpointId(snap.activeEndpointId || 'official');
            setParams((prev) => ({
              ...snap.defaults,
              ...(initialDraft.params || {}),
              model: normalizeModelId((initialDraft.params || {}).model || snap.defaults.model),
              seed: prev.seed ?? 0,
            }));
          }
        }
        if (snap.presets.length > 0 && !snap.presets.some((p) => p.id === presetId)) {
          setPresetId(snap.activePresetId || snap.presets[0].id);
        }
        if (snap.endpoints.length > 0 && !snap.endpoints.some((e) => e.id === endpointId)) {
          setEndpointId(snap.activeEndpointId || snap.endpoints[0].id);
        }
      }, [snap.loaded, snap.presets, snap.endpoints, presetId, endpointId, snap.activePresetId, snap.activeEndpointId, snap.applyStylePreset, snap.defaults]);

      useEffect(() => {
        if (mode !== 'sidebar' || !isActive) return;
        if (!dirtyRef.current && !draftId && !prompt && !negativePrompt && characters.length === 0) return;
        bus.syncSidebarDraftQuiet({
          id: draftId,
          title,
          prompt,
          negativePrompt,
          characters,
          presetId,
          applyStylePreset,
          endpointId,
          params,
          ...referenceMetadata(img2img, preciseRefs, params.model),
          cwd: initialDraft.cwd || '',
          sessionId: currentSessionId(initialDraft),
        });
      }, [mode, isActive, draftId, title, prompt, negativePrompt, characters, presetId, applyStylePreset, endpointId, params, img2img, preciseRefs]);

      useEffect(() => {
        if (!generating) return;
        setNowTick(Date.now());
        const timer = setInterval(() => {
          setNowTick(Date.now());
        }, 500);
        return () => clearInterval(timer);
      }, [generating]);

      const patchParams = (patch, remember = true) => {
        dirtyRef.current = true;
        setParams((prev) => {
          const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
          if (remember) bus.rememberConfig({ defaults: next });
          return next;
        });
      };

      const changeEndpoint = (nextId) => {
        dirtyRef.current = true;
        setEndpointId(nextId);
        bus.rememberConfig({ activeEndpointId: nextId });
      };

      const changeApplyStyle = (nextApply) => {
        dirtyRef.current = true;
        setApplyStylePreset(nextApply);
        bus.rememberConfig({ applyStylePreset: nextApply });
      };

      const currentPreset = useMemo(
        () => snap.presets.find((p) => p.id === presetId) || null,
        [snap.presets, presetId]
      );
      const currentEndpoint = useMemo(
        () => snap.endpoints.find((e) => e.id === endpointId) || snap.endpoints[0] || null,
        [snap.endpoints, endpointId]
      );
      const merged = useMemo(
        () => mergePromptPreview(prompt, negativePrompt, currentPreset, applyStylePreset),
        [prompt, negativePrompt, currentPreset, applyStylePreset]
      );

      const openImageLightbox = onOpenLightbox || ((img) => setLocalLightbox(img));

      const handleSelectPreset = (nextPreset) => {
        dirtyRef.current = true;
        const nextApply = nextPreset.id !== 'none';
        setPresetId(nextPreset.id);
        setApplyStylePreset(nextApply);
        if (nextPreset.paramOverrides && Object.keys(nextPreset.paramOverrides).length > 0) {
          setParams((prev) => {
            const nextParams = { ...prev, ...nextPreset.paramOverrides };
            bus.rememberConfig({ activePresetId: nextPreset.id, applyStylePreset: nextApply, defaults: nextParams });
            return nextParams;
          });
        } else {
          bus.rememberConfig({ activePresetId: nextPreset.id, applyStylePreset: nextApply });
        }
      };

      const durableDraftId = (id) => (
        id && !id.startsWith('local-') && !id.startsWith('blank-') && !id.startsWith('remix-')
          ? id
          : undefined
      );

      const buildDraftPayload = () => ({
        id: durableDraftId(serverDraftIdRef.current) || durableDraftId(draftId),
        title,
        prompt,
        negativePrompt,
        characters,
        presetId,
        applyStylePreset,
        endpointId,
        params,
        ...referenceMetadata(img2img, preciseRefs, params.model),
        cwd: initialDraft.cwd || '',
        sessionId: currentSessionId(initialDraft),
      });

      const handleSaveDraft = async () => {
        if (activeBatchesRef.current.size > 0 || saving) return null;
        const saveEpoch = draftEpochRef.current;
        setSaving(true);
        setErrorMsg('');
        setNoticeMsg('');
        try {
          const res = await apiPost('/draft/save', buildDraftPayload());
          if (saveEpoch !== draftEpochRef.current) return null;
          dirtyRef.current = false;
          serverDraftIdRef.current = res.draft.id;
          setDraftId(res.draft.id);
          hydratedIdRef.current = res.draft.id;
          hydratedRevRef.current = `${res.draft.id}:${initialDraft._syncRev || res.draft.updatedAt || 0}`;
          onDraftSaved?.(res.draft);
          bus.setDraftLocal(res.draft.id, res.draft, res.images);
          setSavedTip(true);
          if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
          savedTimerRef.current = setTimeout(() => setSavedTip(false), 1800);
          return res.draft;
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          return null;
        } finally {
          setSaving(false);
        }
      };

      const handleGenerate = async (overrideParams = null, count = batchCount) => {
        if (saving) return;
        setErrorMsg('');
        setNoticeMsg('');
        const controller = new AbortController();
        const epoch = draftEpochRef.current;
        const batchId = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        activeBatchesRef.current.set(batchId, controller);
        setGenerating(true);

        // Freeze every input at click time so switching styles/prompts immediately never mutates queued tasks.
        const snapshot = cloneGenerationSnapshot(buildDraftPayload(), img2img, preciseRefs, overrideParams);
        const snapDraft = snapshot.draftPayload;
        const snapPresetName = currentPreset && snapDraft.applyStylePreset && currentPreset.id !== 'none'
          ? currentPreset.name
          : '';
        const snapEndpointName = currentEndpoint?.name || '';
        const amount = Math.min(10, Math.max(1, Math.floor(Number(count) || 1)));
        const taskList = Array.from({ length: amount }, (_, i) => {
          taskSeqRef.current += 1;
          return {
            id: `${batchId}-${i}`,
            batchId,
            number: taskSeqRef.current,
            status: 'queued',
            startedAt: 0,
            width: snapshot.params.width,
            height: snapshot.params.height,
            endpointName: snapEndpointName,
            presetName: snapPresetName,
          };
        });
        setGenerationTasks((prev) => [...taskList, ...prev.filter((x) => x.status === 'queued' || x.status === 'running')]);
        // Select the first new task once; subsequent preview clicks remain user-controlled.
        setSelectedPreviewId(taskList[0].id);
        try {
          let serverDraftId = snapDraft.id || durableDraftId(serverDraftIdRef.current);
          // Create one durable draft shared across concurrent batches so all results attach to the same history.
          if (!serverDraftId) {
            let pending = pendingDraftSaveRef.current;
            if (!pending || pending.epoch !== epoch) {
              const promise = apiPost('/draft/save', snapDraft).then((saved) => {
                if (epoch === draftEpochRef.current) {
                  serverDraftIdRef.current = saved.draft.id;
                  setDraftId(saved.draft.id);
                  hydratedIdRef.current = saved.draft.id;
                  hydratedRevRef.current = `${saved.draft.id}:${initialDraft._syncRev || saved.draft.updatedAt || 0}`;
                  onDraftSaved?.(saved.draft);
                  bus.setDraftLocal(saved.draft.id, saved.draft, saved.images || []);
                }
                return saved.draft.id;
              });
              pending = { epoch, promise };
              pendingDraftSaveRef.current = pending;
              promise.finally(() => {
                if (pendingDraftSaveRef.current === pending) pendingDraftSaveRef.current = null;
              }).catch(() => {});
            }
            serverDraftId = await pending.promise;
            if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
          }
          const generationRefs = await prepareGenerationReferences(
            { img2img: snapshot.img2img, preciseRefs: snapshot.preciseRefs, params: snapshot.params },
            controller.signal
          );
          if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
          await runGenerationQueue(taskList, snap.maxConcurrency ?? 5, controller.signal, async (task) => {
            try {
              const startedAt = Date.now();
              setGenerationTasks((prev) => prev.map((x) => x.id === task.id ? { ...x, status: 'running', startedAt } : x));
              const res = await apiPost('/generate', {
                draftId: serverDraftId,
                title: snapDraft.title,
                prompt: snapDraft.prompt,
                negativePrompt: snapDraft.negativePrompt,
                characters: snapDraft.characters,
                presetId: snapDraft.presetId,
                applyStylePreset: snapDraft.applyStylePreset,
                endpointId: snapDraft.endpointId,
                ...generationRefs,
                cwd: snapDraft.cwd,
                sessionId: snapDraft.sessionId,
              }, controller.signal);
              const created = bus.recordGeneration(res, serverDraftId, { ...snapDraft, id: serverDraftId });
              const createdIds = new Set(created.map((x) => x.id));
              if (epoch === draftEpochRef.current) {
                setImages((prev) => [...created, ...prev.filter((x) => !createdIds.has(x.id))]);
                setGenerationTasks((prev) => prev.filter((x) => x.id !== task.id));
                // Only replace this task's selected placeholder; never jump away from a viewed old image.
                setSelectedPreviewId((id) => id === task.id ? (created[0]?.id || null) : id);
              }
            } catch (err) {
              if (epoch === draftEpochRef.current) {
                const cancelled = controller.signal.aborted || err?.name === 'AbortError';
                setGenerationTasks((prev) => prev.map((x) => x.id === task.id ? {
                  ...x, status: cancelled ? 'cancelled' : 'error',
                  error: cancelled ? '' : String(err?.message || err),
                } : x));
              }
              throw err;
            }
          });
        } catch (err) {
          const cancelled = controller.signal.aborted || err?.name === 'AbortError';
          if (epoch === draftEpochRef.current) {
            setGenerationTasks((prev) => prev.map((x) => {
              if (x.batchId !== batchId || (x.status !== 'queued' && x.status !== 'running')) return x;
              return { ...x, status: 'cancelled', error: '' };
            }));
            if (cancelled) setNoticeMsg(t('card.cancelled'));
            else setErrorMsg(`${String(err?.message || err)} · ${t('card.batchStopped')}`);
          }
        } finally {
          activeBatchesRef.current.delete(batchId);
          if (activeBatchesRef.current.size === 0) {
            setGenerating(false);
            void bus.refreshState(true);
          }
        }
      };

      const handleCancelGenerate = (targetBatchId = '') => {
        if (typeof targetBatchId === 'string' && targetBatchId) {
          const controller = activeBatchesRef.current.get(targetBatchId);
          try { controller?.abort(); } catch {}
          return;
        }
        for (const controller of activeBatchesRef.current.values()) {
          try { controller.abort(); } catch {}
        }
      };

      const handlePromptKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          void handleGenerate();
        }
      };

      const updateChar = (idx, patch) => {
        dirtyRef.current = true;
        setCharacters((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
      };

      const addChar = () => {
        dirtyRef.current = true;
        setShowChars(true);
        setCharacters((prev) => [
          ...prev,
          { id: `char-${Date.now()}`, label: `${t('card.charLabel')} ${prev.length + 1}`, prompt: '', uc: '', center: { x: 0.5, y: 0.5 }, enabled: true },
        ]);
      };

      const removeChar = (idx) => {
        dirtyRef.current = true;
        setCharacters((prev) => prev.filter((_, i) => i !== idx));
      };

      const handleSetAsStyleCover = async (img) => {
        const targetPresetId = (currentPreset && currentPreset.id !== 'none') ? currentPreset.id : (img?.presetId && img.presetId !== 'none' ? img.presetId : '');
        if (!targetPresetId || !img?.id) return;
        setErrorMsg('');
        try {
          await apiPost('/presets/cover', { presetId: targetPresetId, imageId: img.id });
          await bus.refreshState(true);
          setCoverTip(true);
          if (coverTimerRef.current) clearTimeout(coverTimerRef.current);
          coverTimerRef.current = setTimeout(() => setCoverTip(false), 1800);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
        }
      };

      const previewQueue = [...generationTasks, ...images];
      const activeTaskCount = generationTasks.filter((x) => x.status === 'queued' || x.status === 'running').length;
      const selectedPreview = previewQueue.find((x) => x.id === selectedPreviewId) || images[0] || generationTasks[0] || null;
      const activeImage = selectedPreview?.url ? selectedPreview : null;
      const activeTask = selectedPreview && !selectedPreview.url ? selectedPreview : null;
      const selectedImageIdx = activeImage ? Math.max(0, images.findIndex((x) => x.id === activeImage.id)) : 0;

      const handleDeletePreview = async () => {
        if (!activeImage || deletingImage) return;
        if (deletePendingId !== activeImage.id) { setDeletePendingId(activeImage.id); return; }
        const targetId = activeImage.id;
        setDeletingImage(true);
        try {
          await apiPost('/gallery/delete', { id: targetId, deleteFile: bus?.getSnapshot().deleteFile ?? false });
          bus.removeImageLocal(targetId);
          setImages((prev) => prev.filter((x) => x.id !== targetId));
          setSelectedPreviewId((id) => id === targetId ? null : id);
          setDeletePendingId('');
        } catch (err) { setErrorMsg(String(err?.message || err)); }
        finally { setDeletingImage(false); }
      };
      const missingToken = Boolean(currentEndpoint && !currentEndpoint.tokenStatus?.configured);

      useEffect(() => {
        if (!params.useCoords || !characters.length) { setShowCoordPopover(false); return; }
        if (!showCoordPopover) return;
        const handleOutside = (e) => {
          if (!coordPopoverRef.current?.contains(e.target) && !coordBtnRef.current?.contains(e.target)) setShowCoordPopover(false);
        };
        const handleEsc = (e) => { if (e.key === 'Escape') setShowCoordPopover(false); };
        document.addEventListener('pointerdown', handleOutside, true);
        window.addEventListener('keydown', handleEsc);
        return () => { document.removeEventListener('pointerdown', handleOutside, true); window.removeEventListener('keydown', handleEsc); };
      }, [showCoordPopover, params.useCoords, characters.length]);
      const isV5Medium = isV5MediumModel(params.model);
      const isV5 = isV5Model(params.model);
      const displaySteps = isV5Medium ? 14 : params.steps;
      const displaySampler = isV5Medium ? 'k_euler_ancestral' : params.sampler;
      const displayCfgRescale = isV5Medium ? 0 : params.cfgRescale;
      const displayUcPreset = isV5Medium ? 0 : params.ucPreset;

      // Preview Canvas Section (shown on right column in wide sidebar, below controls otherwise)
      const renderCanvas = () => {
        const previewEpoch = draftEpochRef.current;
        if (mode === 'inline' && !activeImage && !activeTask && previewQueue.length === 0) return null;
        return h('div', { className: 'nais-canvas-card' },
          h('div', { className: 'nais-preview-stage' },
            activeImage && images.length > 1
              ? h(React.Fragment, null,
                  h('button', {
                    type: 'button',
                    className: 'nais-stage-nav nais-stage-nav-prev',
                    title: t('common.prev'),
                    'aria-label': t('common.prev'),
                    onClick: (e) => { e.stopPropagation(); setSelectedPreviewId(images[(selectedImageIdx - 1 + images.length) % images.length].id); },
                  }),
                  h('button', {
                    type: 'button',
                    className: 'nais-stage-nav nais-stage-nav-next',
                    title: t('common.next'),
                    'aria-label': t('common.next'),
                    onClick: (e) => { e.stopPropagation(); setSelectedPreviewId(images[(selectedImageIdx + 1) % images.length].id); },
                  })
                )
              : null,
            activeImage
              ? h('button', {
                  type: 'button',
                  className: 'nais-img-btn',
                  'aria-label': t('card.zoomImage'),
                  onClick: () => openImageLightbox({ items: images.length > 0 ? images : [activeImage], index: selectedImageIdx }),
                },
                  h('img', {
                    className: 'nais-preview-img',
                    src: activeImage.url,
                    alt: activeImage.title || activeImage.fileName || 'Generated image',
                  })
                )
              : activeTask ? null : h('div', { className: 'nais-canvas-empty' },
                  h('div', { className: 'nais-canvas-empty-icon' }, h(StudioIcon, { size: 22 })),
                  h('div', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-secondary)' } }, t('card.canvasEmptyTitle')),
                  h('div', { className: 'nais-muted', style: { maxWidth: '240px' } }, t('card.canvasEmptySub'))
                ),
            activeTask
              ? h('div', { className: 'nais-task-preview' },
                  activeTask.status === 'running' ? h('div', { className: 'nais-spinner' }) : h(StudioIcon, { size: 24 }),
                  h('strong', null,
                    activeTask.status === 'running'
                      ? `${t('card.task.running')} · #${activeTask.number} · ${activeTask.startedAt ? Math.max(0, Math.floor((nowTick - activeTask.startedAt) / 1000)) : 0}s`
                      : `${t(`card.task.${activeTask.status}`)} · #${activeTask.number}`
                  ),
                  h('span', { className: 'nais-muted' }, [activeTask.presetName, activeTask.endpointName, `${activeTask.width}×${activeTask.height}`].filter(Boolean).join(' · ')),
                  activeTask.error ? h('span', { className: 'nais-error' }, activeTask.error) : null,
                  activeTask.status === 'running' || activeTask.status === 'queued'
                    ? h('button', {
                        type: 'button',
                        className: 'nais-btn nais-btn-danger nais-btn-sm',
                        onClick: () => handleCancelGenerate(activeTask.batchId),
                      }, t('card.cancel'))
                    : h('button', {
                        type: 'button',
                        className: 'nais-btn nais-btn-sm',
                        onClick: () => {
                          setGenerationTasks((prev) => prev.filter((x) => x.id !== activeTask.id));
                          setSelectedPreviewId((id) => (id === activeTask.id ? null : id));
                        },
                      }, t('common.close'))
                )
              : null
          ),
          activeImage
            ? h('div', { className: 'nais-canvas-footer' },
                h('div', { className: 'nais-row-between' },
                  h('span', { className: 'nais-muted', style: { fontVariantNumeric: 'tabular-nums' } },
                    `Seed ${activeImage.seed} · ${activeImage.params?.width || ''}×${activeImage.params?.height || ''} · ${Math.round((activeImage.durationMs || 0) / 100) / 10}s`
                  ),
                  h('div', { className: 'nais-row', style: { gap: '5px' } },
                    h(StarButton, { bus, item: activeImage, t, onError: setErrorMsg }),
                    h(UpscaleButton, { bus, item: activeImage, t, onError: setErrorMsg, onUpscaled: (newImg) => {
                      if (previewEpoch !== draftEpochRef.current) return;
                      setImages((prev) => [newImg, ...prev.filter((img) => img.id !== newImg.id)]);
                      setSelectedPreviewId(newImg.id);
                    } }),
                    h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => void bus.addReferenceToStudio(activeImage, 'img2img').catch((err) => setErrorMsg(String(err?.message || err))) }, t('refs.asImg2img')),
                    h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => void bus.addReferenceToStudio(activeImage, 'precise').catch((err) => setErrorMsg(String(err?.message || err))) }, t('refs.asPrecise')),
                    (currentPreset && currentPreset.id !== 'none') || (activeImage.presetId && activeImage.presetId !== 'none')
                      ? h('button', {
                          type: 'button',
                          className: 'nais-btn nais-btn-sm',
                          onClick: () => void handleSetAsStyleCover(activeImage),
                        }, h(PaletteIcon, { size: 12 }), coverTip ? t('card.coverUpdated') : t('card.setStyleCover'))
                      : null,
                    h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-sm',
                      onClick: () => patchParams({ seed: activeImage.seed }, false),
                    }, h(LockIcon, { size: 12 }), t('card.lockSeed')),
                    h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-sm nais-btn-danger',
                      disabled: deletingImage,
                      onBlur: () => setDeletePendingId(''),
                      onClick: () => void handleDeletePreview(),
                    }, deletePendingId === activeImage.id ? t('common.confirmDelete') : t('common.delete')),
                    h('a', {
                      href: `${activeImage.url}&download=1`,
                      download: activeImage.fileName || 'novelai.png',
                      className: 'nais-btn nais-btn-sm',
                      style: { textDecoration: 'none' },
                    }, h(DownloadIcon, { size: 12 }), t('card.download'))
                  )
                ),
                null // The shared task/image filmstrip is rendered outside the selected image's footer.
              )
            : null,
          previewQueue.length > 0
            ? h('div', { className: 'nais-thumbs nais-queue-strip', 'aria-label': t('card.queue') },
                previewQueue.map((entry, idx) => h('button', {
                  key: entry.id,
                  type: 'button',
                  className: entry.url ? 'nais-thumb' : `nais-thumb nais-task-thumb nais-task-${entry.status}`,
                  'data-active': selectedPreview?.id === entry.id ? 'true' : 'false',
                  title: entry.url
                    ? (entry.title || entry.fileName || `Image ${idx + 1}`)
                    : `${t(`card.task.${entry.status}`)} #${entry.number}${entry.presetName ? ` · ${entry.presetName}` : ''}`,
                  onClick: () => { setSelectedPreviewId(entry.id); setDeletePendingId(''); },
                }, entry.url
                    ? h('img', { src: entry.url, alt: entry.title || entry.fileName || 'Image' })
                    : h(React.Fragment, null,
                        entry.status === 'running' ? h('span', { className: 'nais-spinner' }) : h('span', null, `#${entry.number}`),
                        h('small', null, t(`card.task.${entry.status}`))
                      )
                ))
              )
            : null
        );
      };

      const importPng = async (file) => {
        if (!file || importingPng) return;
        if (!['image/png', 'image/webp'].includes(file.type) && !/\.(png|webp)$/i.test(file.name)) { setErrorMsg(t('png.onlyPng')); return; }
        const epoch = draftEpochRef.current;
        setImportingPng(true); setErrorMsg('');
        try {
          const result = await apiPost('/parse-png', { dataUrl: await readImageFile(file) });
          if (epoch !== draftEpochRef.current) return;
          const imported = result.draft || {};
          dirtyRef.current = true;
          setPrompt(imported.prompt || ''); setNegativePrompt(imported.negativePrompt || '');
          setCharacters(Array.isArray(imported.characters) ? imported.characters : []);
          setShowChars(Boolean(imported.characters?.length)); setShowNeg(Boolean(imported.negativePrompt));
          if (imported.title) setTitle(imported.title);
          const keys = ['width', 'height', 'steps', 'scale', 'cfgRescale', 'sampler', 'noiseSchedule', 'seed', 'ucPreset', 'qualityToggle', 'varietyPlus', 'useCoords', 'model'];
          const patch = Object.fromEntries(keys.filter((key) => imported.params?.[key] !== undefined).map((key) => [key, key === 'model' ? normalizeModelId(imported.params[key]) : imported.params[key]]));
          patchParams(patch, false);
          setNoticeMsg(`${t('png.imported')} (Seed ${imported.params?.seed ?? 0})`);
        } catch (err) { if (epoch === draftEpochRef.current) setErrorMsg(String(err?.message || err)); }
        finally { setImportingPng(false); }
      };

      // Controls Column
      const controlsContent = h('div', { className: 'nais-studio-controls' },
        // Sidebar title + endpoint row
        mode === 'sidebar'
          ? h('div', { className: 'nais-row-between' },
              h('input', {
                type: 'text',
                className: 'nais-input',
                style: { flex: '1 1 160px', fontWeight: 600 },
                value: title,
                placeholder: t('card.defaultTitle'),
                onChange: (e) => { dirtyRef.current = true; setTitle(e.target.value); },
              }),
              h('select', {
                className: 'nais-select nais-select-inline',
                value: endpointId,
                title: t('card.endpointLabel'),
                'aria-label': t('card.endpointLabel'),
                onChange: (e) => changeEndpoint(e.target.value),
              }, snap.endpoints.map((ep) => h('option', { key: ep.id, value: ep.id }, ep.name)))
            )
          : null,

        // Missing token warning banner
        missingToken
          ? h('div', { className: 'nais-warn' },
              h('span', null, currentEndpoint.id === 'official' ? t('card.noTokenOfficial') : t('card.noTokenCustom')),
              openSidebar
                ? h('button', {
                    type: 'button',
                    className: 'nais-btn nais-btn-sm',
                    onClick: () => openSidebar({ ...buildDraftPayload(), id: draftId || initialDraft.id }, 'settings', images),
                  }, t('card.goSettings'))
                : null
            )
          : null,

        // Panel 1: Style Presets
        h('div', { className: 'nais-panel' },
          h('div', { className: 'nais-row-between' },
            h('span', { className: 'nais-label' }, h(PaletteIcon, { size: 13 }), t('card.styleLabel')),
            h('div', { className: 'nais-row', style: { gap: '10px' } },
              h(ToggleSwitch, {
                checked: Boolean(snap.showStylePrompt),
                onChange: (v) => bus.setShowStylePrompt(v),
                label: t('card.showStylePrompt'),
              }),
              h(ToggleSwitch, {
                checked: applyStylePreset,
                onChange: (v) => changeApplyStyle(v),
                label: t('card.applyStyle'),
              }),
              openSidebar && mode === 'inline'
                ? h('button', {
                    type: 'button',
                    className: 'nais-btn nais-btn-ghost nais-btn-sm',
                    onClick: () => openSidebar({ ...buildDraftPayload(), id: draftId || initialDraft.id }, 'presets', images),
                  }, t('card.manageStyles'))
                : null
            )
          ),
          h(StylePresetPicker, {
            presets: snap.presets,
            history: snap.history,
            presetId,
            applyStylePreset,
            onSelect: handleSelectPreset,
            onOpenLightbox: openImageLightbox,
            t,
          }),
          snap.showStylePrompt
            ? (currentPreset && applyStylePreset && (currentPreset.positivePrefix || currentPreset.positiveSuffix || currentPreset.negativeSuffix)
                ? h('div', { className: 'nais-style-preview' },
                    currentPreset.positivePrefix ? h('div', null, h('span', { className: 'nais-style-tag-label' }, t('card.stylePrefix')), currentPreset.positivePrefix) : null,
                    currentPreset.positiveSuffix ? h('div', null, h('span', { className: 'nais-style-tag-label' }, t('card.styleSuffix')), currentPreset.positiveSuffix) : null,
                    currentPreset.negativeSuffix ? h('div', null, h('span', { className: 'nais-style-tag-label' }, t('card.styleNeg')), currentPreset.negativeSuffix) : null
                  )
                : h('div', { className: 'nais-muted' }, t('card.noExtraStyle')))
            : null
        ),

        // Panel 2: Prompts (Scene + Characters + Negative)
        h('div', { className: 'nais-panel' },
          h('div', { className: 'nais-section' },
            h('div', { className: 'nais-row-between' },
              h('span', { className: 'nais-label' },
                h(SparklesIcon, { size: 13 }),
                t('card.promptLabel'),
                h('span', { className: 'nais-sublabel' }, t('card.promptSub'))
              ),
              h('div', { className: 'nais-row' },
                h('span', { className: 'nais-muted', style: { fontVariantNumeric: 'tabular-nums' } }, `${prompt.length} ${t('card.charsCount')}`),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', disabled: importingPng, onClick: () => pngInputRef.current?.click() }, importingPng ? h('span', { className: 'nais-refresh-spin' }, h(RefreshIcon, { size: 12 })) : null, t('png.import')),
                h('input', { type: 'file', accept: 'image/png,image/webp,.png,.webp', ref: pngInputRef, style: { display: 'none' }, onChange: (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importPng(file); } })
              )
            ),
            h(HighlightedTextarea, {
              className: 'nais-textarea',
              value: prompt,
              placeholder: t('card.promptPlaceholder'),
              onKeyDown: handlePromptKeyDown,
              onChange: (e) => { dirtyRef.current = true; setPrompt(e.target.value); },
            })
          ),

          // Multi-character Prompts
          h('div', { className: 'nais-section', style: { paddingTop: '2px' } },
            h('div', { className: 'nais-row-between' },
              h('button', {
                type: 'button',
                className: 'nais-details-btn',
                onClick: () => setShowChars((v) => !v),
              }, h(UsersIcon, { size: 13 }), `${showChars ? '▾' : '▸'} ${t('card.charsTitle')} (${characters.length})`),
              h('div', { className: 'nais-row' },
                characters.length > 0 ? h(ToggleSwitch, { label: t('card.useCoords'), checked: Boolean(params.useCoords), onChange: (v) => { patchParams({ useCoords: v }); if (!v) setShowCoordPopover(false); } }) : null,
                characters.length > 0 && Boolean(params.useCoords) ? h('div', { style: { position: 'relative' } },
                  h('button', { type: 'button', ref: coordBtnRef, className: `nais-btn nais-btn-sm${showCoordPopover ? ' nais-btn-primary' : ''}`, 'aria-expanded': showCoordPopover, onClick: () => setShowCoordPopover((v) => !v) }, t('coords.openBoard')),
                  showCoordPopover ? h('div', { className: 'nais-coord-popover', ref: coordPopoverRef }, h(CharacterCoordBoard, { characters, params, updateChar, patchParams, t })) : null
                ) : null,
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: addChar }, h(PlusIcon, { size: 12 }), t('card.addChar'))
              )
            ),
            showChars && characters.length > 0
              ? h('div', { className: 'nais-section' },
                  characters.map((ch, idx) => h('div', { key: ch.id || idx, className: 'nais-char-box' },
                    h('div', { className: 'nais-row-between' },
                      h('div', { className: 'nais-row', style: { gap: '6px' } },
                        h('span', { className: 'nais-char-badge' }, `C${idx + 1}`),
                        h('input', {
                          type: 'text',
                          className: 'nais-input',
                          style: { width: '130px', padding: '3px 8px', fontSize: '12px' },
                          value: ch.label || '',
                          placeholder: `${t('card.charLabel')} ${idx + 1}`,
                          onChange: (e) => updateChar(idx, { label: e.target.value }),
                        })
                      ),
                      h('div', { className: 'nais-row', style: { gap: '4px' } },
                        params.useCoords
                          ? h('div', { className: 'nais-row', style: { gap: '3px' } },
                              [
                                { k: 'card.posLeft', x: 0.25 },
                                { k: 'card.posCenter', x: 0.5 },
                                { k: 'card.posRight', x: 0.75 },
                              ].map((pos) => h('button', {
                                key: pos.k,
                                type: 'button',
                                className: 'nais-btn nais-btn-sm',
                                style: { padding: '2px 6px' },
                                onClick: () => updateChar(idx, { center: { x: pos.x, y: ch.center?.y ?? 0.5 } }),
                              }, t(pos.k))),
                              h('input', {
                                type: 'number', min: 0, max: 1, step: 0.1,
                                className: 'nais-input',
                                title: 'X',
                                style: { width: '48px', padding: '2px 5px', fontSize: '11px' },
                                value: ch.center?.x ?? 0.5,
                                onChange: (e) => updateChar(idx, { center: { x: parseCoord(e.target.value, 0.5), y: ch.center?.y ?? 0.5 } }),
                              }),
                              h('input', {
                                type: 'number', min: 0, max: 1, step: 0.1,
                                className: 'nais-input',
                                title: 'Y',
                                style: { width: '48px', padding: '2px 5px', fontSize: '11px' },
                                value: ch.center?.y ?? 0.5,
                                onChange: (e) => updateChar(idx, { center: { x: ch.center?.x ?? 0.5, y: parseCoord(e.target.value, 0.5) } }),
                              })
                            )
                          : null,
                        h('button', {
                          type: 'button',
                          className: 'nais-btn nais-btn-ghost nais-btn-sm nais-btn-danger',
                          onClick: () => removeChar(idx),
                        }, t('card.remove'))
                      )
                    ),
                    h(HighlightedTextarea, {
                      className: 'nais-textarea nais-compact',
                      value: ch.prompt || '',
                      placeholder: t('card.charPosPlaceholder'),
                      onKeyDown: handlePromptKeyDown,
                      onChange: (e) => updateChar(idx, { prompt: e.target.value }),
                    }),
                    h('input', {
                      type: 'text',
                      className: 'nais-input nais-char-negative',
                      disabled: isV5Medium,
                      value: ch.uc || '',
                      spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off',
                      placeholder: isV5Medium ? t('card.v5MediumNegIgnored') : t('card.charNegPlaceholder'),
                      onChange: (e) => updateChar(idx, { uc: e.target.value }),
                    })
                  ))
                )
              : null
          ),

          // Negative Prompt collapsible
          h('div', { className: 'nais-section', style: { paddingTop: '2px', borderTop: '1px solid var(--dsw-alias-border-l1)' } },
            h('div', { className: 'nais-row-between', style: { paddingTop: '4px' } },
              h('button', {
                type: 'button',
                className: 'nais-details-btn',
                onClick: () => setShowNeg((v) => !v),
              }, `${showNeg ? '▾' : '▸'} ${t('card.negLabel')}`),
              h('span', { className: 'nais-muted' },
                isV5Medium ? t('card.v5MediumNegIgnored') : `${negativePrompt.length} ${t('card.charsCount')}`
              )
            ),
            showNeg
              ? h(HighlightedTextarea, {
                  className: 'nais-textarea nais-compact',
                  disabled: isV5Medium,
                  value: negativePrompt,
                  placeholder: isV5Medium ? t('card.v5MediumNegIgnored') : t('card.negPlaceholder'),
                  onChange: (e) => { dirtyRef.current = true; setNegativePrompt(e.target.value); },
                })
              : null
          )
        ),

        h(ReferencePanel, { bus, t, img2img, preciseRefs, params, patchParams, onError: setErrorMsg,
          onImg2img: (next) => { dirtyRef.current = true; setImg2img(next); },
          onPreciseRefs: (next) => { dirtyRef.current = true; setPreciseRefs(next); },
        }),

        // Panel 3: Model, Resolution Dropdown & Advanced Parameters
        h('div', { className: 'nais-panel' },
          h('div', { className: 'nais-row-between' },
            h('span', { className: 'nais-label' }, h(SlidersIcon, { size: 13 }), t('card.modelAndSize')),
            h('button', {
              type: 'button',
              className: 'nais-btn nais-btn-ghost nais-btn-sm',
              title: t('card.swapSize'),
              onClick: () => patchParams({ width: params.height, height: params.width }),
            }, h(SwapIcon, { size: 12 }), `${params.width}×${params.height}`)
          ),
          h('div', { className: 'nais-model-res-row' },
            h(ModelSelector, {
              models: snap.models,
              value: normalizeModelId(params.model),
              onChange: (nextModel) => patchParams({ model: nextModel }),
              t,
              inline: true,
            }),
            (() => {
              const matchedPreset = SIZE_PRESETS.find((sz) => sz.w === params.width && sz.h === params.height);
              const resValue = matchedPreset ? `${matchedPreset.w}x${matchedPreset.h}` : '__custom__';
              return h('select', {
                className: 'nais-select nais-select-inline',
                value: resValue,
                title: t('card.resolution'),
                'aria-label': t('card.resolution'),
                onChange: (e) => {
                  const val = e.target.value;
                  if (val === '__custom__') return;
                  const [w, ht] = val.split('x').map(Number);
                  if (w > 0 && ht > 0) patchParams({ width: w, height: ht });
                },
              },
                SIZE_PRESETS.map((sz) => h('option', { key: `${sz.w}x${sz.h}`, value: `${sz.w}x${sz.h}` }, t(sz.key))),
                !matchedPreset ? h('option', { value: '__custom__' }, `${t('size.custom')} ${params.width}×${params.height}`) : null
              );
            })()
          ),
          isV5Medium
            ? h('div', { className: 'nais-info-strip' }, t('card.v5MediumHint'))
            : null,

          h('div', { className: 'nais-row-between', style: { paddingTop: '4px', borderTop: '1px solid var(--dsw-alias-border-l1)' } },
            h('button', {
              type: 'button',
              className: 'nais-details-btn',
              onClick: () => setShowParams((v) => !v),
            }, `${showParams ? '▾' : '▸'} ${t('card.paramsToggle')} (${displaySteps} steps · CFG ${params.scale})`),
            h('button', {
              type: 'button',
              className: 'nais-details-btn',
              onClick: () => setShowFinal((v) => !v),
            }, `${showFinal ? '▾' : '▸'} ${t('card.finalPreview')}`)
          ),

          showParams
            ? h('div', { className: 'nais-section', style: { gap: '8px' } },
                // Sliders + exact numeric inputs for Steps / CFG / CFG Rescale
                h('div', { className: 'nais-grid' },
                  h('div', { className: 'nais-slider-card' },
                    h('div', { className: 'nais-row-between' },
                      h('span', { className: 'nais-muted' }, t('card.steps')),
                      h('input', {
                        type: 'number', min: 1, max: 50, step: 1,
                        className: 'nais-val-input',
                        'aria-label': t('card.steps'),
                        disabled: isV5Medium,
                        value: displaySteps,
                        onChange: (e) => patchParams({ steps: Number(e.target.value) || 28 }),
                      })
                    ),
                    h('input', {
                      type: 'range', min: 1, max: 50, step: 1,
                      className: 'nais-range',
                      disabled: isV5Medium,
                      value: displaySteps,
                      onChange: (e) => patchParams({ steps: Number(e.target.value) || 28 }),
                    })
                  ),
                  h('div', { className: 'nais-slider-card' },
                    h('div', { className: 'nais-row-between' },
                      h('span', { className: 'nais-muted' }, t('card.scale')),
                      h('input', {
                        type: 'number', min: 0, max: 20, step: 0.1,
                        className: 'nais-val-input',
                        'aria-label': t('card.scale'),
                        value: params.scale,
                        onChange: (e) => patchParams({ scale: Number(e.target.value) }),
                      })
                    ),
                    h('input', {
                      type: 'range', min: 0, max: 15, step: 0.5,
                      className: 'nais-range',
                      value: Math.min(15, Math.max(0, Number(params.scale) || 0)),
                      onChange: (e) => patchParams({ scale: Number(e.target.value) }),
                    })
                  ),
                  h('div', { className: 'nais-slider-card' },
                    h('div', { className: 'nais-row-between' },
                      h('span', { className: 'nais-muted' }, t('card.cfgRescale')),
                      h('input', {
                        type: 'number', min: 0, max: 1, step: 0.05,
                        className: 'nais-val-input',
                        'aria-label': t('card.cfgRescale'),
                        disabled: isV5Medium,
                        value: displayCfgRescale,
                        onChange: (e) => patchParams({ cfgRescale: Number(e.target.value) }),
                      })
                    ),
                    h('input', {
                      type: 'range', min: 0, max: 1, step: 0.05,
                      className: 'nais-range',
                      disabled: isV5Medium,
                      value: displayCfgRescale,
                      onChange: (e) => patchParams({ cfgRescale: Number(e.target.value) }),
                    })
                  )
                ),
                // Selectors & numeric fields
                h('div', { className: 'nais-grid' },
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.sampler')),
                    h('select', {
                      className: 'nais-select',
                      disabled: isV5Medium,
                      value: displaySampler,
                      onChange: (e) => patchParams({ sampler: e.target.value }),
                    }, SAMPLERS.map((s) => h('option', { key: s.id, value: s.id }, s.label)))
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.noise')),
                    h('select', {
                      className: 'nais-select',
                      value: params.noiseSchedule,
                      onChange: (e) => patchParams({ noiseSchedule: e.target.value }),
                    }, NOISE_SCHEDULES.map((n) => h('option', { key: n.id, value: n.id }, n.label)))
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.ucPreset')),
                    h('select', {
                      className: 'nais-select',
                      disabled: isV5Medium,
                      value: displayUcPreset,
                      onChange: (e) => patchParams({ ucPreset: Number(e.target.value) }),
                    }, UC_PRESETS.map((u) => h('option', { key: u.value, value: u.value }, t(u.key))))
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.width')),
                    h('input', {
                      type: 'number', min: 64, max: 2048, step: 64, className: 'nais-input',
                      value: params.width,
                      onChange: (e) => patchParams({ width: Number(e.target.value) || 832 }),
                    })
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.height')),
                    h('input', {
                      type: 'number', min: 64, max: 2048, step: 64, className: 'nais-input',
                      value: params.height,
                      onChange: (e) => patchParams({ height: Number(e.target.value) || 1216 }),
                    })
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, `${t('card.seed')} (${t('card.seedHint')})`),
                    h('div', { className: 'nais-row', style: { gap: '4px', flexWrap: 'nowrap' } },
                      h('input', {
                        type: 'number', min: 0, max: 4294967295, className: 'nais-input',
                        value: params.seed,
                        onChange: (e) => patchParams({ seed: Math.max(0, Number(e.target.value) || 0) }, false),
                      }),
                      h('button', {
                        type: 'button',
                        className: 'nais-btn nais-btn-sm',
                        onClick: () => patchParams({ seed: 0 }, false),
                      }, t('card.randomSeed'))
                    )
                  )
                ),
                h('div', { className: 'nais-row', style: { gap: '14px', paddingTop: '2px' } },
                  h(ToggleSwitch, {
                    checked: Boolean(params.qualityToggle),
                    onChange: (v) => patchParams({ qualityToggle: v }),
                    label: t('card.qualityToggle'),
                  }),
                  !isV5
                    ? h(ToggleSwitch, {
                        checked: Boolean(params.varietyPlus),
                        onChange: (v) => patchParams({ varietyPlus: v }),
                        label: t('card.varietyPlus'),
                      })
                    : null,
                  h(ToggleSwitch, {
                    checked: Boolean(params.useCoords),
                    onChange: (v) => patchParams({ useCoords: v }),
                    label: t('card.useCoords'),
                  })
                )
              )
            : null,

          showFinal
            ? h('div', { className: 'nais-code-box' },
                h('div', null, h('strong', null, 'Positive: '), merged.finalPrompt || '(empty)'),
                h('div', { style: { marginTop: '6px' } }, h('strong', null, 'Negative: '), isV5Medium ? '(Heavy UC fixed by V5 Medium)' : (merged.finalNegative || '(empty)'))
              )
            : null
        ),

        errorMsg ? h('div', { className: 'nais-error', role: 'alert' }, errorMsg) : null,
        noticeMsg ? h('div', { className: 'nais-muted', role: 'status' }, noticeMsg) : null,

        // Sticky Action Bar
        h('div', { className: 'nais-action-bar', 'data-sticky': mode === 'sidebar' ? 'true' : 'false' },
          h('div', { className: 'nais-row', style: { gap: '6px' } },
            h('button', {
              type: 'button',
              className: 'nais-btn nais-btn-primary',
              disabled: saving,
              title: t('card.generateQueueHint'),
              onClick: () => void handleGenerate(),
            }, h(SparklesIcon, { size: 13 }), activeTaskCount > 0 ? `${t('card.generate')} (${activeTaskCount})` : t('card.generate')),
            h('div', { className: 'nais-row', style: { gap: '4px' } },
              h('select', {
                className: 'nais-select nais-select-inline',
                value: batchCount,
                'aria-label': t('card.batchCount'),
                onChange: (e) => setBatchCount(Number(e.target.value)),
              }, Array.from({ length: 10 }, (_, i) => h('option', { key: i + 1, value: i + 1 }, `${i + 1} ${t('card.imageUnit')}`)))
            ),
            generating
              ? h('button', { type: 'button', className: 'nais-btn nais-btn-danger', onClick: () => handleCancelGenerate() }, t('card.cancel'))
              : null,
            h('button', {
              type: 'button',
              className: 'nais-btn',
              disabled: saving || generating,
              onClick: () => void handleSaveDraft(),
            }, h(SaveIcon, { size: 13 }), savedTip ? t('card.saved') : t('card.saveDraft'))
          ),
          currentEndpoint
            ? h('span', { className: 'nais-muted' },
                `${currentEndpoint.name}${currentPreset && applyStylePreset && currentPreset.id !== 'none' ? ` · ${currentPreset.name}` : ''}`
              )
            : null
        )
      );

      const canvasNode = renderCanvas();

      return h('div', { className: mode === 'inline' ? 'nais-card' : 'nais-section' },
        // Inline card header
        mode === 'inline'
          ? h('div', { className: 'nais-card-head' },
              h('div', { className: 'nais-card-title-wrap' },
                h('span', { className: 'nais-brand-dot' }, h(StudioIcon, { size: 14 })),
                h('span', { className: 'nais-card-title' }, title || t('card.defaultTitle')),
                images.length > 0
                  ? h('span', { className: 'nais-badge nais-badge-ok' }, `${images.length} PNG`)
                  : null
              ),
              h('div', { className: 'nais-head-actions' },
                snap.endpoints.length > 0
                  ? h('select', {
                      className: 'nais-select nais-select-inline',
                      value: endpointId,
                      title: t('card.endpointLabel'),
                      'aria-label': t('card.endpointLabel'),
                      onChange: (e) => changeEndpoint(e.target.value),
                    }, snap.endpoints.map((ep) => h('option', { key: ep.id, value: ep.id }, ep.name)))
                  : null,
                openSidebar
                  ? h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-sm',
                      onClick: () => openSidebar({ ...buildDraftPayload(), id: draftId || initialDraft.id }, 'studio', images),
                    }, h(SidebarOpenIcon, { size: 12 }), t('card.openSidebar'))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'nais-btn nais-btn-ghost nais-btn-sm',
                  onClick: () => setCollapsed((v) => !v),
                }, collapsed ? t('card.expand') : t('card.collapse'))
              )
            )
          : null,

        !collapsed
          ? h('div', {
              className: mode === 'inline' ? 'nais-body' : 'nais-studio-layout',
              'data-mode': mode,
            },
              controlsContent,
              canvasNode ? h('div', { className: 'nais-studio-canvas-col' }, canvasNode) : null
            )
          : null,

        !onOpenLightbox
          ? h(Lightbox, { image: localLightbox, onClose: () => setLocalLightbox(null), t, bus, privacyBlur: snap.privacyBlur })
          : null
      );
    }

    // --- Shared parser for `novelai_compose` and `novelai_generate` tool events ---
    function buildFallbackDraftFromArgs(parsedArgs, draftId, callId) {
      const args = parsedArgs && typeof parsedArgs === 'object' ? parsedArgs : {};
      return {
        id: draftId || `local-${callId || 'draft'}`,
        title: args.title || '',
        prompt: args.prompt || '',
        negativePrompt: args.negative_prompt || '',
        characters: Array.isArray(args.characters)
          ? args.characters.map((c, i) => ({
              id: `char-${i + 1}`,
              label: c.label || '',
              prompt: c.prompt || '',
              uc: c.uc || '',
              center: c.center || { x: 0.5, y: 0.5 },
              enabled: true,
            }))
          : [],
        presetId: args.preset_id || undefined,
        endpointId: args.endpoint_id || undefined,
        params: {
          ...(args.model ? { model: normalizeModelId(args.model) } : {}),
          ...(args.width ? { width: args.width } : {}),
          ...(args.height ? { height: args.height } : {}),
          ...(args.steps ? { steps: args.steps } : {}),
          ...(args.scale !== undefined ? { scale: args.scale } : {}),
          ...(args.sampler ? { sampler: args.sampler } : {}),
          ...(args.noise_schedule ? { noiseSchedule: args.noise_schedule } : {}),
          ...(args.seed !== undefined ? { seed: args.seed } : {}),
        },
      };
    }

    function parseToolArgsSafe(raw) {
      if (!raw) return {};
      if (typeof raw === 'object') return raw;
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        return {};
      }
    }

    function extractTextAndDraftId(content, argsDraftId = '') {
      let draftId = typeof argsDraftId === 'string' ? argsDraftId : '';
      let resultText = '';
      if (Array.isArray(content)) {
        resultText = content
          .map((item) => (item?.type === 'text' ? item.text : ''))
          .join('\n');
        const m = resultText.match(/draftId:\s*([a-zA-Z0-9_-]+)/);
        if (m) draftId = m[1];
      }
      return { draftId, resultText };
    }

    function extractDraftFromToolBlock(block) {
      if (!block) {
        return { settled: false, draftId: '', fallbackDraft: buildFallbackDraftFromArgs({}, '', ''), isError: false, resultText: '' };
      }
      const settled = 'kind' in block;
      const argsRaw = (settled ? block.call?.argsRaw : block.argsRaw) ?? '';
      const parsedArgs = parseToolArgsSafe(argsRaw);
      const { draftId, resultText } = settled
        ? extractTextAndDraftId(block.content, parsedArgs.draft_id)
        : { draftId: typeof parsedArgs.draft_id === 'string' ? parsedArgs.draft_id : '', resultText: '' };
      const fallbackDraft = buildFallbackDraftFromArgs(parsedArgs, draftId, block.callId);
      return { settled, draftId, fallbackDraft, isError: Boolean(settled && block.isError), resultText };
    }

    // The same strict reference format is used by the fence renderer and replay fold.
    function parseInlineDraftId(code) {
      try {
        const value = JSON.parse(code);
        return value && typeof value.draftId === 'string' && /^[a-zA-Z0-9_-]{1,160}$/.test(value.draftId)
          ? value.draftId : '';
      } catch { return ''; }
    }

    function collectInlineDraftIds(text) {
      const ids = [];
      let fence = null;
      let body = [];
      for (const line of String(text || '').split(/\r?\n/)) {
        if (!fence) {
          const match = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)$/.exec(line);
          if (match) {
            fence = { char: match[1][0], length: match[1].length, novelai: match[2].trim().toLowerCase() === 'novelai' };
            body = [];
          }
        } else {
          const close = /^ {0,3}(`+|~+)\s*$/.exec(line);
          if (close && close[1][0] === fence.char && close[1].length >= fence.length) {
            if (fence.novelai) {
              const id = parseInlineDraftId(body.join('\n'));
              if (id && !ids.includes(id)) ids.push(id);
            }
            fence = null;
          } else body.push(line);
        }
      }
      // Markdown also closes a fence at the end of a settled message.
      if (fence?.novelai) {
        const id = parseInlineDraftId(body.join('\n'));
        if (id && !ids.includes(id)) ids.push(id);
      }
      return ids;
    }

    function selectTailItems(turnData, drafts) {
      return (turnData?.items || []).filter((item) =>
        !turnData?.inlineDraftIds?.includes(item.draftId) || !drafts[item.draftId]
      );
    }

    // Event-folding definition so `conversation.chat.turnTail` knows which NovelAI drafts/images belong to each Turn
    const NOVELAI_TURN_DATA_KEY = 'novelai-turn';
    const novelAiTurnDefinition = {
      kind: 'novelai-turn',
      match(event) {
        if (!event || !event.data) return null;
        if (event.type === 'turn/start') {
          return { id: String(event.data.turn), role: 'start' };
        }
        if (event.type === 'tool/call') {
          const toolName = event.data.name;
          if (toolName === 'novelai_compose' || toolName === 'novelai_generate') {
            return { id: String(event.data.turn), role: 'update' };
          }
          return null;
        }
        if (event.type === 'step/start') {
          return { id: String(event.data.turn), role: 'update' };
        }
        if (event.type === 'assistant/message' && event.surfaceOp === 'append') {
          return { id: String(event.data.turn), role: 'update' };
        }
        if (event.type === 'tool/result' && event.data.turn !== undefined && (event.surfaceOp === undefined || event.surfaceOp === 'append')) {
          return { id: String(event.data.turn), role: 'update' };
        }
        return null;
      },
      start(_context, match) {
        return { turn: match.event.data.turn, calls: new Map(), items: [], inlineDraftIds: [] };
      },
      update(context, match) {
        const ev = match.event;
        // Only the latest Step's settled reply survives the host's "Final answer only" mode.
        // Intermediate replies must not hide the fallback card when the process tray collapses.
        if (ev.type === 'step/start') {
          return context.state.inlineDraftIds.length ? { ...context.state, inlineDraftIds: [] } : context.state;
        }
        if (ev.type === 'assistant/message') {
          const content = ev.data?.message?.content || [];
          const inlineDraftIds = content.some((block) => block?.type === 'tool-call') ? [] : [...new Set(content
            .filter((block) => block?.type === 'text' && typeof block.text === 'string')
            .flatMap((block) => collectInlineDraftIds(block.text)))];
          return inlineDraftIds.length === context.state.inlineDraftIds.length &&
            inlineDraftIds.every((id, i) => id === context.state.inlineDraftIds[i])
            ? context.state : { ...context.state, inlineDraftIds };
        }
        if (ev.type === 'tool/call') {
          const calls = new Map(context.state.calls);
          calls.set(String(ev.data.callId), {
            callId: String(ev.data.callId),
            toolName: ev.data.name,
            args: parseToolArgsSafe(ev.data.arguments),
          });
          return { ...context.state, calls };
        }
        if (ev.type !== 'tool/result') return context.state;
        const msg = ev.data?.message;
        if (!msg || msg.isError === true) return context.state;
        const callId = String(msg.source?.callId ?? '');
        const callInfo = context.state.calls.get(callId);
        if (!callInfo) return context.state;
        const { draftId, resultText } = extractTextAndDraftId(msg.content, callInfo.args?.draft_id);
        const fallbackDraft = buildFallbackDraftFromArgs(callInfo.args, draftId, callId);
        const entry = {
          callId,
          toolName: callInfo.toolName,
          draftId: draftId || fallbackDraft.id,
          hasServerDraft: Boolean(draftId),
          fallbackDraft,
          resultText,
        };
        const existingIdx = context.state.items.findIndex((x) => x.draftId === entry.draftId);
        const nextItems = existingIdx >= 0
          ? context.state.items.map((x, i) => (i === existingIdx ? { ...x, ...entry, fallbackDraft: entry.fallbackDraft.prompt ? entry.fallbackDraft : x.fallbackDraft } : x))
          : [...context.state.items, entry];
        return { ...context.state, items: nextItems };
      },
      buildLocationData(context, scope, previous) {
        if (scope !== 'turn' || context.state === undefined) return null;
        if (
          previous?.kind === 'turn' &&
          previous.turn === context.state.turn &&
          previous.key === NOVELAI_TURN_DATA_KEY &&
          previous.value?.items === context.state.items &&
          previous.value?.inlineDraftIds === context.state.inlineDraftIds
        ) {
          return previous;
        }
        return {
          kind: 'turn',
          turn: context.state.turn,
          key: NOVELAI_TURN_DATA_KEY,
          value: { items: context.state.items, inlineDraftIds: context.state.inlineDraftIds },
        };
      },
    };

    // Compact 1-line tool row inside the collapsed thinking/tool-call block (no giant card inside process tray)
    function createToolView(bus) {
      return function NovelAiToolRow(props) {
        const { phase, block, t } = props;
        const snap = useStudioBus(bus);
        const info = phase === 'preparing' ? null : extractDraftFromToolBlock(block);
        const settledCallId = info && info.settled && !info.isError ? (block?.callId || info.draftId || '') : '';
        const draftIdToFetch = info && info.settled ? info.draftId : '';
        const hasCachedDraft = Boolean(draftIdToFetch && snap.drafts[draftIdToFetch]);

        useEffect(() => {
          if (settledCallId) {
            bus.notifyToolSettled(settledCallId, draftIdToFetch);
          } else if (draftIdToFetch && !hasCachedDraft) {
            void bus.fetchDraft(draftIdToFetch);
          }
        }, [settledCallId, draftIdToFetch, hasCachedDraft]);

        if (phase === 'preparing' || !info) {
          return h('div', { className: 'nais-tool-row' },
            h(StudioIcon, { size: 14 }),
            h('span', { className: 'nais-tool-row-title' }, t('brand.short')),
            h('span', { className: 'nais-tool-row-dot', 'aria-hidden': true }),
            h('span', { className: 'nais-tool-row-summary' }, t('card.preparing'))
          );
        }

        if (!info.settled) {
          return h('div', { className: 'nais-tool-row' },
            h(StudioIcon, { size: 14 }),
            h('span', { className: 'nais-tool-row-title' }, t('brand.short')),
            h('span', { className: 'nais-tool-row-dot', 'aria-hidden': true }),
            h('span', { className: 'nais-tool-row-summary' }, `${t('card.running')}${info.fallbackDraft.title ? ` · ${info.fallbackDraft.title}` : ''}`)
          );
        }

        if (info.isError) {
          return h('div', { className: 'nais-tool-row' },
            h(StudioIcon, { size: 14 }),
            h('span', { className: 'nais-tool-row-title' }, t('brand.short')),
            h('span', { className: 'nais-tool-row-dot', 'aria-hidden': true }),
            h('span', { className: 'nais-tool-row-summary nais-tool-row-err' }, info.resultText || 'NovelAI tool call failed')
          );
        }

        const serverDraft = info.draftId ? snap.drafts[info.draftId] : null;
        const serverImages = info.draftId ? (snap.draftImages[info.draftId] || []) : [];
        const labelTitle = serverDraft?.title || info.fallbackDraft.title || t('card.defaultTitle');
        const statusText = serverImages.length > 0
          ? `${t('card.generatedCount')} ${serverImages.length} PNG`
          : t('card.draftReady');

        return h('div', { className: 'nais-tool-row' },
          h(StudioIcon, { size: 14 }),
          h('span', { className: 'nais-tool-row-title' }, t('brand.short')),
          h('span', { className: 'nais-tool-row-dot', 'aria-hidden': true }),
          h('span', { className: 'nais-tool-row-summary' }, `${labelTitle} · ${statusText}`)
        );
      };
    }

    // Compact action card below the assistant's closing reply (always visible, outside collapsed thinking block)
    function createTurnTail(bus, openSidebar, openFullStudio, UpscaleAction = null) {
      return function NovelAiTurnTail(props) {
        const { turn, t } = props;
        const turnData = turn?.data?.get?.(NOVELAI_TURN_DATA_KEY);
        const snap = useStudioBus(bus);
        const items = props.inlineItems || selectTailItems(turnData, snap.drafts);
        const [lightboxImg, setLightboxImg] = useState(null);
        const [selectedImages, setSelectedImages] = useState({});
        const [now, setNow] = useState(Date.now());
        const hasRunning = items.some((item) => snap.inlineTasks[item.draftId || item.callId]?.status === 'running');
        useEffect(() => {
          if (!hasRunning) return;
          const timer = setInterval(() => setNow(Date.now()), 500);
          return () => clearInterval(timer);
        }, [hasRunning]);

        const missingIdsKey = items
          .filter((item) => item.hasServerDraft && item.draftId && !snap.drafts[item.draftId])
          .map((item) => item.draftId)
          .join(',');

        useEffect(() => {
          if (!missingIdsKey) return;
          for (const id of missingIdsKey.split(',')) {
            if (id) void bus.fetchDraft(id);
          }
        }, [missingIdsKey]);

        if (items.length === 0) return null;

        return h('div', {
          className: props.inlineItems ? 'nais-tail-wrap nais-inline' : 'nais-tail-wrap',
          'data-privacy': snap.privacyBlur ? 'true' : 'false',
        },
          items.map((item) => {
            const key = item.draftId || item.callId;
            const serverDraft = snap.drafts[key];
            const serverImages = snap.draftImages[key] || [];
            const effectiveDraft = serverDraft || item.fallbackDraft || {};
            const latestImg = serverImages.find((img) => img.id === selectedImages[key]) || serverImages[0] || null;
            const selectedIndex = latestImg ? serverImages.findIndex((img) => img.id === latestImg.id) : 0;
            const task = snap.inlineTasks[key];
            const running = task?.status === 'running';
            const elapsed = running ? Math.max(0, Math.floor((now - task.startedAt) / 1000)) : 0;
            const actions = h('div', { className: 'nais-tail-actions' },
              h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', disabled: running || !snap.loaded,
                onClick: () => void bus.generateInline(item, effectiveDraft),
              }, running ? h('span', { className: 'nais-spinner', style: { width: '12px', height: '12px', borderWidth: '2px' } }) : h(SparklesIcon, { size: 12 }),
                running ? `${t('card.generating')} · ${elapsed}s` : t(serverImages.length ? 'card.regenerate' : 'card.generate')),
              running ? h('button', { type: 'button', className: 'nais-btn nais-btn-danger nais-btn-sm', onClick: () => task.abortController?.abort() }, t('card.cancel')) : null,
              latestImg && UpscaleAction ? h(UpscaleAction, { bus, item: latestImg, t,
                onUpscaled: (newImg) => setSelectedImages((prev) => ({ ...prev, [key]: newImg.id })),
                onError: (error) => bus.update({ inlineTasks: { ...bus.getSnapshot().inlineTasks, [key]: { ...bus.getSnapshot().inlineTasks[key], error } } }),
              }) : null,
              h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => openSidebar(effectiveDraft, 'studio', serverImages) }, h(SidebarOpenIcon, { size: 12 }), t('card.openSidebar')),
              h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => openFullStudio(effectiveDraft, 'studio', serverImages) }, h(StudioIcon, { size: 12 }), t('card.openFullStudio'))
            );
            const titleText = effectiveDraft.title || t('card.defaultTitle');
            const presetName = snap.presets.find((p) => p.id === effectiveDraft.presetId)?.name || '';
            const subParts = [];
            if (latestImg) {
              subParts.push(`${t('card.generatedCount')} ${serverImages.length} PNG`);
              if (latestImg.seed != null) subParts.push(`Seed ${latestImg.seed}`);
              if (latestImg.params?.width && latestImg.params?.height) {
                subParts.push(`${latestImg.params.width}×${latestImg.params.height}`);
              }
            } else {
              subParts.push(t('card.draftReady'));
              if (effectiveDraft.characters?.length > 0) {
                subParts.push(`${effectiveDraft.characters.length} ${t('card.charLabel')}`);
              }
              if (effectiveDraft.params?.width && effectiveDraft.params?.height) {
                subParts.push(`${effectiveDraft.params.width}×${effectiveDraft.params.height}`);
              }
            }
            if (presetName) subParts.push(presetName);

            if (serverImages.length || running) return h('div', { key, className: 'nais-medium-card' },
              h('div', { className: 'nais-medium-stage' },
                latestImg && serverImages.length > 1 ? h('button', { type: 'button', className: 'nais-stage-nav nais-stage-nav-prev', title: t('common.prev'), 'aria-label': t('common.prev'), onClick: (e) => { e.stopPropagation(); setSelectedImages((prev) => ({ ...prev, [key]: serverImages[(selectedIndex - 1 + serverImages.length) % serverImages.length].id })); } }) : null,
                latestImg && serverImages.length > 1 ? h('button', { type: 'button', className: 'nais-stage-nav nais-stage-nav-next', title: t('common.next'), 'aria-label': t('common.next'), onClick: (e) => { e.stopPropagation(); setSelectedImages((prev) => ({ ...prev, [key]: serverImages[(selectedIndex + 1) % serverImages.length].id })); } }) : null,
                latestImg ? h('button', { type: 'button', className: 'nais-img-btn', 'aria-label': t('card.zoomImage'), onClick: () => setLightboxImg({ items: serverImages, index: selectedIndex }) }, h('img', { src: latestImg.url, alt: titleText, loading: 'lazy' })) : null,
                serverImages.length > 1 ? h('span', { className: 'nais-badge nais-medium-counter' }, `${selectedIndex + 1} / ${serverImages.length}`) : null,
                latestImg ? h(StarButton, { bus, item: latestImg, t, overlay: true, onError: (error) => bus.update({ inlineTasks: { ...bus.getSnapshot().inlineTasks, [key]: { ...bus.getSnapshot().inlineTasks[key], error } } }) }) : null,
                running ? h('div', { className: 'nais-generating-overlay', style: { position: latestImg ? 'absolute' : 'relative' }, role: 'status' }, h('div', { className: 'nais-spinner' }), `${t('card.generating')} · ${elapsed}s`) : null
              ),
              h('div', { className: 'nais-medium-footer' },
                h('div', { className: 'nais-section', style: { gap: '5px' } },
                  h('div', { className: 'nais-tail-title' }, titleText),
                  h('div', { className: 'nais-muted' }, latestImg ? `Seed ${latestImg.seed} · ${latestImg.params?.width || effectiveDraft.params?.width}×${latestImg.params?.height || effectiveDraft.params?.height}${presetName ? ` · ${presetName}` : ''}` : subParts.join(' · ')),
                  serverImages.length > 1 ? h('div', { className: 'nais-thumbs' }, serverImages.map((img) => h('button', { key: img.id, type: 'button', className: 'nais-thumb', 'data-active': latestImg.id === img.id, onClick: () => setSelectedImages((prev) => ({ ...prev, [key]: img.id })), 'aria-label': `Seed ${img.seed}` }, h('img', { src: img.url, alt: img.title || titleText, loading: 'lazy' })))) : null,
                  task?.error ? h('div', { className: 'nais-error', role: 'alert' }, task.error) : null
                ),
                actions
              )
            );
            return h('div', { key: item.draftId || item.callId, className: 'nais-tail-card', style: { flexWrap: 'wrap' } },
              task?.error ? h('div', { className: 'nais-error', role: 'alert', style: { width: '100%' } }, task.error) : null,
              h('div', { className: 'nais-tail-left' },
                latestImg
                  ? h('button', {
                      type: 'button',
                      className: 'nais-tail-thumb',
                      title: t('card.zoomImage'),
                      'aria-label': `${titleText} - ${t('card.zoomImage')}`,
                      onClick: () => setLightboxImg({ items: serverImages, index: 0 }),
                    }, h('img', { src: latestImg.url, alt: titleText, loading: 'lazy' }))
                  : h('span', { className: 'nais-tail-icon-tile' }, h(StudioIcon, { size: 17 })),
                h('div', { className: 'nais-tail-meta' },
                  h('div', { className: 'nais-tail-title' }, titleText),
                  h('div', { className: 'nais-tail-sub' }, subParts.join(' · '))
                )
              ),
              actions
            );
          }),
          h(Lightbox, { image: lightboxImg, onClose: () => setLightboxImg(null), t, bus, privacyBlur: snap.privacyBlur })
        );
      };
    }

    // A Markdown fence becomes the same card used by the Turn tail.
    function createInlineCard(bus, CardList) {
      return function NovelAiInlineCard(props) {
        const draftId = props.meta?.trim() ? '' : parseInlineDraftId(props.code);
        const snap = useStudioBus(bus);
        const [status, setStatus] = useState('loading');
        const [attempt, setAttempt] = useState(0);
        const draft = draftId ? snap.drafts[draftId] : null;
        useEffect(() => {
          if (!draftId || draft) return;
          let active = true;
          setStatus('loading');
          void bus.fetchDraft(draftId).then((result) => {
            if (active) setStatus(result?.draft ? 'ready' : 'error');
          });
          return () => { active = false; };
        }, [draftId, Boolean(draft), attempt]);
        if (!draftId) return props.children;
        if (!draft) return h('div', { className: 'nais-tail-wrap nais-inline', 'data-privacy': snap.privacyBlur ? 'true' : 'false', role: 'status' },
          h('div', { className: 'nais-tail-card' },
            h('span', null, props.t(status === 'error' ? 'card.inlineUnavailable' : 'card.inlineLoading')),
            status === 'error' && h('button', {
              type: 'button', className: 'nais-btn nais-btn-sm',
              onClick: () => setAttempt((value) => value + 1),
            }, props.t('card.inlineRetry'))
          )
        );
        return h(CardList, { ...props, inlineItems: [{ draftId, hasServerDraft: true, fallbackDraft: draft }] });
      };
    }

    // --- Sidebar Tab: Style Presets Manager ---
    function PresetsPanel({ bus, t, onApplyPreset, onOpenLightbox }) {
      const snap = useStudioBus(bus);
      const [editing, setEditing] = useState(null);
      const [confirmDeleteId, setConfirmDeleteId] = useState('');
      const [status, setStatus] = useState('');
      const [error, setError] = useState('');
      const [coverBusyId, setCoverBusyId] = useState('');
      const [showGalleryPicker, setShowGalleryPicker] = useState(false);
      const [draggingId, setDraggingId] = useState('');
      const [dragOverId, setDragOverId] = useState('');
      const draggingIdRef = useRef('');
      const fileInputRef = useRef(null);
      const coverInputRef = useRef(null);
      const coverTargetIdRef = useRef('');

      // Map each preset id to its FIRST (earliest) generated history image as fixed cover fallback
      const fallbackCovers = useMemo(() => buildPresetFallbackCovers(snap.history), [snap.history]);

      const handleReorderDrop = async (fromId, targetId) => {
        setDraggingId('');
        setDragOverId('');
        draggingIdRef.current = '';
        if (!fromId || !targetId || fromId === targetId) return;
        const prevPresets = snap.presets;
        const nextPresets = reorderPresetList(prevPresets, fromId, targetId);
        if (nextPresets === prevPresets) return;
        setError('');
        setStatus('');
        bus.update({ presets: nextPresets });
        try {
          const res = await apiPost('/presets/reorder', { ids: nextPresets.map((p) => p.id) });
          if (Array.isArray(res?.presets)) {
            bus.update({ presets: res.presets });
          }
          setStatus(t('presets.reordered'));
        } catch (err) {
          bus.update({ presets: prevPresets });
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const startNew = () => {
        setError('');
        setStatus('');
        setConfirmDeleteId('');
        setShowGalleryPicker(false);
        setEditing({
          id: '',
          _afterId: '',
          name: '',
          description: '',
          positivePrefix: '',
          positiveSuffix: '',
          negativeSuffix: '',
          paramOverrides: {
            scale: 5.5,
            cfgRescale: 0,
            steps: 28,
            sampler: 'k_dpmpp_2m_sde',
            noiseSchedule: 'karras',
          },
        });
      };

      const startEdit = (preset) => {
        setError('');
        setStatus('');
        setConfirmDeleteId('');
        setShowGalleryPicker(false);
        setEditing({ ...preset, _afterId: '', paramOverrides: { ...(preset.paramOverrides || {}) } });
      };

      const startDuplicate = (preset) => {
        setError('');
        setStatus('');
        setConfirmDeleteId('');
        setShowGalleryPicker(false);
        setEditing({
          ...preset,
          id: '',
          _afterId: preset.id,
          name: `${preset.name} (Copy)`,
          coverUrl: '',
          coverFile: '',
          builtin: false,
          paramOverrides: { ...(preset.paramOverrides || {}) },
        });
      };

      const saveEditing = async () => {
        if (!editing?.name?.trim()) {
          setError(t('presets.nameRequired'));
          return;
        }
        setError('');
        try {
          const { _afterId, ...payload } = editing;
          await apiPost('/presets/upsert', payload);
          await bus.refreshState(true);
          setEditing(null);
          setShowGalleryPicker(false);
          setStatus(t('presets.saved'));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const openCoverLightbox = (presetId) => {
        if (!onOpenLightbox) return;
        onOpenLightbox(buildPresetCoverLightbox(snap.presets, fallbackCovers, presetId));
      };

      const triggerCoverUpload = (presetId) => {
        coverTargetIdRef.current = presetId;
        coverInputRef.current?.click();
      };

      const handleCoverFileSelected = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        const targetId = coverTargetIdRef.current;
        if (!file || !targetId) return;
        setError('');
        setStatus('');
        setCoverBusyId(targetId);
        try {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('读取图片失败'));
            reader.readAsDataURL(file);
          });
          const res = await apiPost('/presets/cover', { presetId: targetId, dataUrl });
          await bus.refreshState(true);
          if (editing && editing.id === targetId && res.preset) {
            setEditing((prev) => (prev ? { ...prev, coverUrl: res.preset.coverUrl, coverFile: res.preset.coverFile } : prev));
          }
          setStatus(t('card.coverUpdated'));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        } finally {
          setCoverBusyId('');
        }
      };

      const handleCoverFromGallery = async (presetId, imageId) => {
        setError('');
        setStatus('');
        setCoverBusyId(presetId);
        try {
          const res = await apiPost('/presets/cover', { presetId, imageId });
          await bus.refreshState(true);
          if (editing && editing.id === presetId && res.preset) {
            setEditing((prev) => (prev ? { ...prev, coverUrl: res.preset.coverUrl, coverFile: res.preset.coverFile } : prev));
          }
          setShowGalleryPicker(false);
          setStatus(t('card.coverUpdated'));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        } finally {
          setCoverBusyId('');
        }
      };

      const handleClearCover = async (presetId) => {
        setError('');
        setStatus('');
        setCoverBusyId(presetId);
        try {
          await apiPost('/presets/cover', { presetId, clear: true });
          await bus.refreshState(true);
          if (editing && editing.id === presetId) {
            setEditing((prev) => (prev ? { ...prev, coverUrl: '', coverFile: '' } : prev));
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        } finally {
          setCoverBusyId('');
        }
      };

      const handleDelete = async (id) => {
        if (confirmDeleteId !== id) {
          setConfirmDeleteId(id);
          return;
        }
        setConfirmDeleteId('');
        setError('');
        try {
          await apiPost('/presets/delete', { id });
          if (editing && editing.id === id) setEditing(null);
          await bus.refreshState(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const handleSetDefault = async (id) => {
        setError('');
        try {
          await apiPost('/settings/update', { activePresetId: id });
          await bus.refreshState(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const handleExport = () => {
        const blob = new Blob([JSON.stringify(snap.presets, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'novelai-style-presets.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };

      const handleImportFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : parsed?.presets;
          const res = await apiPost('/presets/import', { presets: list });
          await bus.refreshState(true);
          setStatus(`${t('presets.imported')}: ${res.imported}`);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const renderEditCard = () => {
        if (!editing) return null;
        const canManageCover = Boolean(editing.id && editing.id !== 'none');
        const effectiveCoverUrl = editing.coverUrl || (!editing.coverCleared && editing.id ? fallbackCovers[editing.id]?.url : '') || '';
        return h('div', { key: `edit-${editing.id || 'new'}`, className: 'nais-item-card', 'data-active': 'true', style: { gridColumn: '1 / -1' } },
          h('div', { className: 'nais-preset-card-row' },
            h('div', { className: 'nais-preset-main' },
              h('div', { className: 'nais-grid-2' },
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-label' }, t('presets.name')),
                  h('input', {
                    type: 'text', className: 'nais-input', value: editing.name,
                    onChange: (e) => setEditing((v) => ({ ...v, name: e.target.value })),
                  })
                ),
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-label' }, t('presets.desc')),
                  h('input', {
                    type: 'text', className: 'nais-input', value: editing.description || '',
                    onChange: (e) => setEditing((v) => ({ ...v, description: e.target.value })),
                  })
                )
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('presets.prefix')),
                h('textarea', {
                  className: 'nais-textarea nais-compact', value: editing.positivePrefix || '',
                  spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off',
                  placeholder: 'masterpiece, best quality, artist:xxx...',
                  onChange: (e) => setEditing((v) => ({ ...v, positivePrefix: e.target.value })),
                })
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('presets.suffix')),
                h('textarea', {
                  className: 'nais-textarea nais-compact', value: editing.positiveSuffix || '',
                  spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off',
                  placeholder: 'soft lighting, delicate lineart, luminous colors...',
                  onChange: (e) => setEditing((v) => ({ ...v, positiveSuffix: e.target.value })),
                })
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('presets.neg')),
                h('textarea', {
                  className: 'nais-textarea nais-compact', value: editing.negativeSuffix || '',
                  spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off',
                  placeholder: 'lowres, bad anatomy, worst quality...',
                  onChange: (e) => setEditing((v) => ({ ...v, negativeSuffix: e.target.value })),
                })
              ),
              h('div', { className: 'nais-section' },
                h('span', { className: 'nais-muted' }, t('presets.overrides')),
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-muted' }, t('card.model')),
                  h(ModelSelector, {
                    models: snap.models,
                    value: normalizeModelId(editing.paramOverrides?.model || ''),
                    allowInherit: true,
                    t,
                    onChange: (model) => setEditing((v) => ({
                      ...v,
                      paramOverrides: { ...v.paramOverrides, model },
                    })),
                  })
                ),
                h('div', { className: 'nais-grid' },
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.scale')),
                    h('input', {
                      type: 'number', step: 0.5, className: 'nais-input',
                      value: editing.paramOverrides?.scale ?? '',
                      onChange: (e) => setEditing((v) => ({ ...v, paramOverrides: { ...v.paramOverrides, scale: e.target.value === '' ? '' : Number(e.target.value) } })),
                    })
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.cfgRescale')),
                    h('input', {
                      type: 'number', step: 0.05, className: 'nais-input',
                      value: editing.paramOverrides?.cfgRescale ?? '',
                      onChange: (e) => setEditing((v) => ({ ...v, paramOverrides: { ...v.paramOverrides, cfgRescale: e.target.value === '' ? '' : Number(e.target.value) } })),
                    })
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.steps')),
                    h('input', {
                      type: 'number', step: 1, className: 'nais-input',
                      value: editing.paramOverrides?.steps ?? '',
                      onChange: (e) => setEditing((v) => ({ ...v, paramOverrides: { ...v.paramOverrides, steps: e.target.value === '' ? '' : Number(e.target.value) } })),
                    })
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.sampler')),
                    h('select', {
                      className: 'nais-select',
                      value: editing.paramOverrides?.sampler || '',
                      onChange: (e) => setEditing((v) => ({ ...v, paramOverrides: { ...v.paramOverrides, sampler: e.target.value } })),
                    },
                      h('option', { value: '' }, '—'),
                      SAMPLERS.map((s) => h('option', { key: s.id, value: s.id }, s.label))
                    )
                  ),
                  h('div', { className: 'nais-field' },
                    h('label', { className: 'nais-muted' }, t('card.noise')),
                    h('select', {
                      className: 'nais-select',
                      value: editing.paramOverrides?.noiseSchedule || '',
                      onChange: (e) => setEditing((v) => ({ ...v, paramOverrides: { ...v.paramOverrides, noiseSchedule: e.target.value } })),
                    },
                      h('option', { value: '' }, '—'),
                      NOISE_SCHEDULES.map((n) => h('option', { key: n.id, value: n.id }, n.label))
                    )
                  )
                )
              ),
              canManageCover && showGalleryPicker && snap.history.length > 0
                ? h('div', { className: 'nais-section' },
                    h('span', { className: 'nais-muted' }, t('presets.pickGallery')),
                    h('div', { className: 'nais-cover-picker-row' },
                      snap.history.slice(0, 12).map((item) => h('button', {
                        key: item.id,
                        type: 'button',
                        className: 'nais-thumb',
                        title: item.title || item.fileName || item.id,
                        onClick: () => void handleCoverFromGallery(editing.id, item.id),
                      }, h('img', { src: item.url, alt: item.title || 'Gallery image' })))
                    )
                  )
                : null,
              h('div', { className: 'nais-row' },
                h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: () => void saveEditing() }, t('presets.save')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => { setEditing(null); setShowGalleryPicker(false); } }, t('presets.cancel')),
                canManageCover && snap.history.length > 0
                  ? h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-sm',
                      onClick: () => setShowGalleryPicker((v) => !v),
                    }, h(GalleryIcon, { size: 12 }), t('presets.pickGallery'))
                  : null
              )
            ),
            canManageCover
              ? h('div', { className: 'nais-preset-cover-col' },
                  effectiveCoverUrl
                    ? h('button', {
                        type: 'button',
                        className: 'nais-preset-cover-btn',
                        'aria-label': t('card.zoomImage'),
                        onClick: () => onOpenLightbox && onOpenLightbox({
                          url: effectiveCoverUrl,
                          title: editing.name,
                          fileName: `${editing.name || editing.id}.png`,
                          isCover: true,
                        }),
                      }, h('img', { src: effectiveCoverUrl, alt: editing.name || t('presets.cover') }))
                    : h('button', {
                        type: 'button',
                        className: 'nais-preset-cover-empty',
                        disabled: coverBusyId === editing.id,
                        onClick: () => triggerCoverUpload(editing.id),
                      }, h(GalleryIcon, { size: 18 }), h('span', null, t('presets.noCover'))),
                  h('div', { className: 'nais-preset-cover-actions' },
                    h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-ghost nais-btn-sm',
                      disabled: coverBusyId === editing.id,
                      onClick: () => triggerCoverUpload(editing.id),
                    }, effectiveCoverUrl ? t('presets.changeCover') : t('presets.uploadCover')),
                    editing.coverUrl
                      ? h('button', {
                          type: 'button',
                          className: 'nais-btn nais-btn-ghost nais-btn-sm nais-btn-danger',
                          disabled: coverBusyId === editing.id,
                          onClick: () => void handleClearCover(editing.id),
                        }, t('presets.clearCover'))
                      : null
                  )
                )
              : null
          )
        );
      };

      return h('div', { className: 'nais-section', style: { gap: '10px' } },
        h('div', { className: 'nais-page-head' },
          h('div', { className: 'nais-section', style: { gap: '2px' } },
            h('div', { className: 'nais-page-title' }, t('presets.title')),
            h('div', { className: 'nais-muted' }, t('presets.subtitle'))
          ),
          h('div', { className: 'nais-row', style: { gap: '6px' } },
            h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: startNew }, h(PlusIcon, { size: 12 }), t('presets.add')),
            h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: handleExport }, t('presets.export')),
            h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => fileInputRef.current?.click() }, t('presets.import')),
            h('input', { ref: fileInputRef, type: 'file', accept: '.json', style: { display: 'none' }, onChange: handleImportFile }),
            h('input', { ref: coverInputRef, type: 'file', accept: 'image/png,image/jpeg,image/webp', style: { display: 'none' }, onChange: handleCoverFileSelected })
          )
        ),
        error ? h('div', { className: 'nais-error', role: 'alert' }, error) : null,
        status ? h('div', { className: 'nais-success', role: 'status' }, status) : null,

        h('div', { className: 'nais-presets-grid' },
          // Only show editor at top when creating a brand new preset
          editing && !editing.id && !editing._afterId ? renderEditCard() : null,

          snap.presets.map((preset) => {
            // In-place editing directly inside the preset's own card slot (spans full grid row)
            if (editing && editing.id === preset.id) {
              return renderEditCard();
            }
            const isDef = snap.activePresetId === preset.id;
            const ov = preset.paramOverrides || {};
            const ovTags = [];
            if (ov.model) ovTags.push(snap.models.find((m) => m.id === normalizeModelId(ov.model))?.label || ov.model);
            if (ov.steps !== undefined) ovTags.push(`Steps ${ov.steps}`);
            if (ov.scale !== undefined) ovTags.push(`CFG ${ov.scale}`);
            if (ov.sampler) ovTags.push(SAMPLERS.find((s) => s.id === ov.sampler)?.label || ov.sampler);
            if (ov.noiseSchedule) ovTags.push(ov.noiseSchedule);
            const showCoverSlot = preset.id !== 'none';
            const fallbackItem = preset.coverCleared ? null : fallbackCovers[preset.id];
            const coverUrl = preset.coverUrl || fallbackItem?.url || '';
            const posText = [preset.positivePrefix, preset.positiveSuffix].map((s) => (s || '').trim()).filter(Boolean).join(', ');
            const negText = (preset.negativeSuffix || '').trim();

            const canDrag = !editing;
            const isDragging = draggingId === preset.id;
            const isDragOver = dragOverId === preset.id && draggingId && draggingId !== preset.id;

            const cardEl = h('div', {
              key: preset.id,
              className: 'nais-preset-v2-card',
              'data-active': isDef ? 'true' : 'false',
              'data-dragging': isDragging ? 'true' : 'false',
              'data-drag-over': isDragOver ? 'true' : 'false',
              draggable: canDrag,
              onDragStart: canDrag ? (e) => {
                draggingIdRef.current = preset.id;
                setDraggingId(preset.id);
                setDragOverId('');
                try {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', preset.id);
                } catch {}
              } : undefined,
              onDragOver: canDrag ? (e) => {
                const activeDragId = draggingIdRef.current || draggingId;
                if (!activeDragId || activeDragId === preset.id) return;
                e.preventDefault();
                try { e.dataTransfer.dropEffect = 'move'; } catch {}
                if (dragOverId !== preset.id) setDragOverId(preset.id);
              } : undefined,
              onDragLeave: canDrag ? (e) => {
                if (dragOverId === preset.id && !e.currentTarget.contains(e.relatedTarget)) {
                  setDragOverId('');
                }
              } : undefined,
              onDrop: canDrag ? (e) => {
                e.preventDefault();
                let fromId = draggingIdRef.current || draggingId;
                if (!fromId) {
                  try { fromId = e.dataTransfer.getData('text/plain'); } catch {}
                }
                void handleReorderDrop(fromId, preset.id);
              } : undefined,
              onDragEnd: canDrag ? () => {
                draggingIdRef.current = '';
                setDraggingId('');
                setDragOverId('');
              } : undefined,
            },
              h('div', { className: 'nais-preset-hero' },
                isDef
                  ? h('span', { className: 'nais-badge nais-badge-accent nais-preset-hero-badge' },
                      h('span', { className: 'nais-status-dot' }),
                      t('presets.isDefault')
                    )
                  : null,
                showCoverSlot
                  ? (coverUrl
                      ? h(React.Fragment, null,
                          h('button', {
                            type: 'button',
                            className: 'nais-preset-cover-btn',
                            title: t('card.zoomImage'),
                            'aria-label': `${preset.name} - ${t('card.zoomImage')}`,
                            onClick: () => openCoverLightbox(preset.id),
                          }, h('img', { src: coverUrl, alt: preset.name, loading: 'lazy', draggable: false })),
                          h('button', {
                            type: 'button',
                            className: 'nais-btn nais-btn-sm nais-preset-hero-change',
                            disabled: coverBusyId === preset.id,
                            onClick: (e) => { e.stopPropagation(); triggerCoverUpload(preset.id); },
                          }, t('presets.changeCover'))
                        )
                      : h('button', {
                          type: 'button',
                          className: 'nais-preset-cover-empty',
                          disabled: coverBusyId === preset.id,
                          onClick: () => triggerCoverUpload(preset.id),
                        }, h(GalleryIcon, { size: 20 }), h('span', null, t('presets.noCover'))))
                  : h('div', { className: 'nais-preset-hero-placeholder' },
                      h(PaletteIcon, { size: 22 }),
                      h('span', null, t('card.noExtraStyle'))
                    )
              ),
              h('div', { className: 'nais-preset-body' },
                h('div', { className: 'nais-preset-info' },
                  h('div', { className: 'nais-preset-title-row' },
                    canDrag
                      ? h('span', { className: 'nais-preset-drag-grip', title: t('presets.dragHint'), 'aria-hidden': true }, '⋮⋮')
                      : null,
                    h('strong', { title: preset.name }, preset.name),
                    h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: () => onApplyPreset(preset) }, t('presets.useNow'))
                  ),
                  preset.description
                    ? h('div', {
                        className: 'nais-muted',
                        style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11px' },
                        title: preset.description,
                      }, preset.description)
                    : null,
                  ovTags.length > 0
                    ? h('div', {
                        className: 'nais-muted',
                        style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '10.5px' },
                        title: ovTags.join(' · '),
                      }, ovTags.join(' · '))
                    : null,
                  (posText || negText)
                    ? h('div', { className: 'nais-preset-snippets' },
                        posText
                          ? h('div', { title: posText },
                              h('span', { className: 'nais-style-tag-label' }, t('card.stylePosShort')),
                              posText
                            )
                          : null,
                        negText
                          ? h('div', { title: negText },
                              h('span', { className: 'nais-style-tag-label' }, t('card.styleNegShort')),
                              negText
                            )
                          : null
                      )
                    : null
                ),
                h('div', { className: 'nais-preset-actions' },
                  !isDef
                    ? h('button', { type: 'button', className: 'nais-btn nais-btn-ghost nais-btn-sm', onClick: () => void handleSetDefault(preset.id) }, t('presets.setDefault'))
                    : null,
                  h('button', { type: 'button', className: 'nais-btn nais-btn-ghost nais-btn-sm', onClick: () => startEdit(preset) }, t('presets.edit')),
                  h('button', { type: 'button', className: 'nais-btn nais-btn-ghost nais-btn-sm', onClick: () => startDuplicate(preset) }, t('presets.duplicate')),
                  preset.id !== 'none'
                    ? h('button', {
                        type: 'button',
                        className: 'nais-btn nais-btn-ghost nais-btn-sm nais-btn-danger',
                        onBlur: () => { if (confirmDeleteId === preset.id) setConfirmDeleteId(''); },
                        onClick: () => void handleDelete(preset.id),
                      }, confirmDeleteId === preset.id ? t('presets.confirmDelete') : t('presets.delete'))
                    : null
                )
              )
            );

            if (editing && !editing.id && editing._afterId === preset.id) {
              return h(React.Fragment, { key: preset.id }, cardEl, renderEditCard());
            }
            return cardEl;
          })
        )
      );
    }

    // --- Sidebar Tab: Gallery ---
    function GalleryPanel({ bus, t, onLoadToStudio, onOpenLightbox }) {
      const snap = useStudioBus(bus);
      const [copiedId, setCopiedId] = useState('');
      const [confirmDeleteId, setConfirmDeleteId] = useState('');
      const [error, setError] = useState('');
      const copyTimerRef = useRef(null);
      const [search, setSearch] = useState('');
      const [styleFilter, setStyleFilter] = useState('');
      const [starOnly, setStarOnly] = useState(false);
      const [sessionOnly, setSessionOnly] = useState(false);
      const [visibleCount, setVisibleCount] = useState(60);
      const [cleanConfirm, setCleanConfirm] = useState('');
      const [cleaning, setCleaning] = useState(false);
      const [showFolderMenu, setShowFolderMenu] = useState(false);
      const folderMenuRef = useRef(null);
      const outputDirs = snap.outputDirs || [];
      const multipleFolders = outputDirs.filter((entry) => entry.count > 0).length > 1;
      useEffect(() => {
        if (!showFolderMenu) return;
        const handleOutside = (e) => { if (!folderMenuRef.current?.contains(e.target)) setShowFolderMenu(false); };
        const handleEsc = (e) => { if (e.key === 'Escape') setShowFolderMenu(false); };
        document.addEventListener('pointerdown', handleOutside, true);
        window.addEventListener('keydown', handleEsc);
        return () => { document.removeEventListener('pointerdown', handleOutside, true); window.removeEventListener('keydown', handleEsc); };
      }, [showFolderMenu]);
      const sessionId = currentSessionId(snap.sidebarDraft);
      const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        return (snap.history || []).filter((item) => (!starOnly || item.starred) && (!sessionOnly || (sessionId && item.sessionId === sessionId)) && (!styleFilter || item.presetId === styleFilter) && (!query || [item.title, item.fileName, item.prompt, item.finalPrompt, item.negativePrompt, item.seed, ...(item.characters || []).map((ch) => ch.prompt)].join(' ').toLowerCase().includes(query)));
      }, [snap.history, search, styleFilter, starOnly, sessionOnly, sessionId]);
      const unstarred = (snap.history || []).filter((item) => !item.starred && (!sessionOnly || (sessionId && item.sessionId === sessionId)));
      const cleanKey = JSON.stringify([unstarred.map((x) => x.id), snap.deleteFile, sessionOnly, sessionId]);
      useEffect(() => { setVisibleCount(60); }, [search, styleFilter, starOnly, sessionOnly, sessionId]);
      const runAction = async (action) => { setError(''); try { await action(); } catch (err) { setError(String(err?.message || err)); } };
      const handleClean = async () => {
        if (cleanConfirm !== cleanKey) { setCleanConfirm(cleanKey); return; }
        const ids = unstarred.map((item) => item.id);
        setCleanConfirm(''); setCleaning(true);
        await runAction(async () => {
          const result = await apiPost('/gallery/clear-unstarred', { deleteFile: bus?.getSnapshot().deleteFile ?? false, ...(sessionOnly ? { sessionId } : {}) });
          // Remove from every preview store as well as gallery; use server IDs if supplied.
          const remaining = new Set((result.history || []).map((item) => item.id));
          ids.filter((id) => !remaining.has(id)).forEach((id) => bus.removeImageLocal(id));
          if (result.history) bus.update({ history: result.history });
          else await bus.refreshState(true);
        });
        setCleaning(false);
      };

      useEffect(() => {
        bus.refreshIfStale(500);
        const onFocus = () => bus.refreshIfStale(1500);
        window.addEventListener('focus', onFocus);
        return () => {
          window.removeEventListener('focus', onFocus);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
      }, [bus]);

      const headerBar = h('div', { className: 'nais-page-head' },
        h('div', { className: 'nais-row', style: { gap: '8px' } },
          h('div', { className: 'nais-page-title' }, t('gallery.title')),
          h('span', { className: 'nais-badge' }, `${(snap.history || []).length}`)
        ),
        h('button', {
          type: 'button',
          className: 'nais-btn nais-btn-sm',
          disabled: snap.loading,
          onClick: () => void bus.refreshState(true),
        }, h(RefreshIcon, { size: 12 }), snap.loading ? t('gallery.refreshing') : t('gallery.refresh'))
      );

      const toolbar = h('div', { className: 'nais-panel' },
        h('div', { className: 'nais-row' },
          h('input', { type: 'search', className: 'nais-input', style: { flex: '1 1 180px' }, value: search, placeholder: t('gallery.search'), 'aria-label': t('gallery.search'), onChange: (e) => setSearch(e.target.value) }),
          h('select', { className: 'nais-select nais-select-inline', value: styleFilter, 'aria-label': t('gallery.allStyles'), onChange: (e) => setStyleFilter(e.target.value) },
            h('option', { value: '' }, t('gallery.allStyles')), snap.presets.map((p) => h('option', { key: p.id, value: p.id }, p.name))),
          h('div', { ref: folderMenuRef, style: { position: 'relative' } },
            h('button', { type: 'button', className: 'nais-btn nais-btn-sm', 'aria-expanded': multipleFolders ? showFolderMenu : undefined, onClick: () => {
              if (multipleFolders) setShowFolderMenu((v) => !v);
              else void runAction(() => apiPost('/open-folder', { dir: outputDirs[0]?.dir }));
            } }, `${t('gallery.openFolder')}${multipleFolders ? ' ▾' : ''}`),
            multipleFolders && showFolderMenu ? h('div', { className: 'nais-folder-popover' }, outputDirs.map((entry) => h('button', {
              key: entry.dir, type: 'button', className: 'nais-btn nais-btn-sm', title: entry.dir,
              onClick: () => { setShowFolderMenu(false); void runAction(() => apiPost('/open-folder', { dir: entry.dir })); },
            }, entry.label, h('span', { className: 'nais-badge' }, `${entry.count} ${t('card.imageUnit')}`)))) : null
          )
        ),
        h('div', { className: 'nais-row' },
          h('button', { type: 'button', className: 'nais-pill', 'data-active': starOnly, 'aria-pressed': starOnly, onClick: () => setStarOnly((v) => !v) }, t('gallery.starOnly')),
          h('button', { type: 'button', className: 'nais-pill', 'data-active': sessionOnly, 'aria-pressed': sessionOnly, disabled: !sessionId, title: !sessionId ? t('gallery.noSession') : sessionId, onClick: () => setSessionOnly((v) => !v) }, t('gallery.sessionOnly')),
          h(ToggleSwitch, { checked: snap.deleteFile, onChange: bus.setDeleteFile, label: t('gallery.deleteFile') }),
          h('button', { type: 'button', className: 'nais-btn nais-btn-sm nais-btn-danger', disabled: !unstarred.length || cleaning, onClick: () => void handleClean(), onBlur: () => setCleanConfirm('') }, `${t(cleanConfirm === cleanKey ? 'gallery.cleanConfirm' : 'gallery.clean')} (${unstarred.length})`)
        )
      );

      const handleDelete = async (id) => {
        if (confirmDeleteId !== id) {
          setConfirmDeleteId(id);
          return;
        }
        setConfirmDeleteId('');
        setError('');
        try {
          await apiPost('/gallery/delete', { id, deleteFile: bus?.getSnapshot().deleteFile ?? false });
          bus.removeImageLocal(id);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const handleCopy = async (item) => {
        try {
          await navigator.clipboard.writeText(item.finalPrompt || item.prompt || '');
          setCopiedId(item.id);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
          copyTimerRef.current = setTimeout(() => setCopiedId(''), 1500);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      return h('div', { className: 'nais-section', style: { gap: '10px' } },
        headerBar,
        toolbar,
        error ? h('div', { className: 'nais-error', role: 'alert' }, error) : null,
        !filtered.length ? h('div', { className: 'nais-muted' }, t(snap.history.length ? 'gallery.noMatches' : 'gallery.empty')) : null,
        h('div', { className: 'nais-gallery-grid' },
          filtered.slice(0, visibleCount).map((item, idx) => h('div', { key: item.id, className: 'nais-gallery-card' },
            h('div', { className: 'nais-gallery-preview' },
            item.upscaleFactor >= 2 ? h('span', { className: 'nais-badge nais-badge-accent', style: { position: 'absolute', top: '6px', left: '6px', zIndex: 2, pointerEvents: 'none' } }, '2x') : null,
            h(StarButton, { bus, item, t, overlay: true, onError: setError }),
            h('button', {
              type: 'button',
              className: 'nais-img-btn nais-gallery-img-wrap',
              'aria-label': t('card.zoomImage'),
              onClick: () => onOpenLightbox({ items: filtered, index: idx }),
            },
              h('img', { src: item.url, alt: item.title || item.fileName || 'Image', loading: 'lazy' })
            )),
            h('div', { className: 'nais-gallery-meta' },
              h('div', { style: { fontWeight: 600, fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                item.title || item.fileName || item.id
              ),
              h('div', { className: 'nais-muted', style: { fontVariantNumeric: 'tabular-nums' } },
                `${item.params?.width || ''}×${item.params?.height || ''} · ${item.seed}`
              ),
              h('div', { className: 'nais-muted', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                `${item.endpointName || ''}${item.presetName ? ` · ${item.presetName}` : ''}`
              ),
              h('div', { className: 'nais-row', style: { gap: '4px', paddingTop: '2px' } },
                h(UpscaleButton, { bus, item, t, compact: true, onError: setError }),
                h('button', {
                  type: 'button',
                  className: 'nais-btn nais-btn-sm',
                  onClick: () => onLoadToStudio(item),
                }, t('gallery.loadToStudio')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', title: t('gallery.revealFileTip'), onClick: () => void runAction(() => apiPost('/open-folder', { imageId: item.id })) }, t('gallery.revealFile')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => void runAction(() => bus.addReferenceToStudio(item, 'img2img')) }, t('refs.asImg2img')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => void runAction(() => bus.addReferenceToStudio(item, 'precise')) }, t('refs.asPrecise')),
                h('button', {
                  type: 'button',
                  className: 'nais-btn nais-btn-sm',
                  onClick: () => void handleCopy(item),
                }, copiedId === item.id ? t('gallery.copied') : t('gallery.copyPrompt')),
                h('button', {
                  type: 'button',
                  className: 'nais-btn nais-btn-ghost nais-btn-sm nais-btn-danger',
                  onBlur: () => { if (confirmDeleteId === item.id) setConfirmDeleteId(''); },
                  onClick: () => void handleDelete(item.id),
                }, confirmDeleteId === item.id ? t('gallery.confirmDelete') : t('gallery.delete'))
              )
            )
          ))
        ),
        filtered.length > visibleCount ? h('button', { type: 'button', className: 'nais-btn', onClick: () => setVisibleCount((n) => n + 60) }, `${t('gallery.more')} ${filtered.length - visibleCount} ${t('gallery.remainingUnit')}`) : null
      );
    }

    // --- Sidebar Tab: Switchable Upstream Endpoints & General Settings ---
    function SettingsPanel({ bus, t }) {
      const snap = useStudioBus(bus);
      const [editingEp, setEditingEp] = useState(null);
      const [confirmDeleteId, setConfirmDeleteId] = useState('');
      const [tokenInput, setTokenInput] = useState('');
      const [extraHeadersText, setExtraHeadersText] = useState('{}');
      const [testingId, setTestingId] = useState('');
      const [testResult, setTestResult] = useState(null);
      const [status, setStatus] = useState('');
      const [error, setError] = useState('');

      const [waifuCache, setWaifuCache] = useState(null);
      const [clearingWaifuCache, setClearingWaifuCache] = useState(false);
      useEffect(() => {
        const controller = new AbortController();
        // Status is metadata only: never fetch the runtime/model or create a worker here.
        void fetch(`${API_BASE}/waifu2x/status`, { signal: controller.signal }).then(async (res) => {
          const data = await res.json();
          if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
          if (!controller.signal.aborted) setWaifuCache(data);
        }).catch((err) => { if (!controller.signal.aborted) { setWaifuCache({ totalBytes: 0 }); setError(String(err?.message || err)); } });
        return () => controller.abort();
      }, []);
      const waifuBusy = Object.values(snap.upscaleTasks).some((task) => ['preparing', 'running', 'saving'].includes(task.status));

      const [outputDir, setOutputDir] = useState(snap.outputDir || '');
      const [maxConcurrency, setMaxConcurrency] = useState(snap.maxConcurrency ?? 5);
      const [defaults, setDefaults] = useState(snap.defaults);

      useEffect(() => {
        setOutputDir(snap.outputDir || '');
        setMaxConcurrency(snap.maxConcurrency ?? 5);
        setDefaults(snap.defaults);
      }, [snap.outputDir, snap.maxConcurrency, snap.defaults]);

      const startAddEndpoint = () => {
        setError('');
        setStatus('');
        setConfirmDeleteId('');
        setTokenInput('');
        setExtraHeadersText('{}');
        setEditingEp({
          id: '',
          name: '',
          description: '',
          generateUrl: '',
          accountUrl: '',
          authHeader: 'Authorization',
          authPrefix: 'Bearer ',
          proxyUrl: '',
          setActive: true,
        });
      };

      const startEditEndpoint = (ep) => {
        setError('');
        setStatus('');
        setConfirmDeleteId('');
        setTokenInput('');
        setExtraHeadersText(JSON.stringify(ep.extraHeaders || {}, null, 2));
        setEditingEp({ ...ep });
      };

      const saveEndpoint = async () => {
        setError('');
        setStatus('');
        let parsedHeaders = {};
        if (extraHeadersText.trim()) {
          try {
            parsedHeaders = JSON.parse(extraHeadersText);
            if (!parsedHeaders || typeof parsedHeaders !== 'object' || Array.isArray(parsedHeaders)) {
              throw new Error(t('settings.epHeadersError'));
            }
          } catch {
            setError(t('settings.epHeadersError'));
            return;
          }
        }
        try {
          await apiPost('/endpoints/upsert', {
            ...editingEp,
            extraHeaders: parsedHeaders,
            token: tokenInput.trim() || undefined,
          });
          await bus.refreshState(true);
          setEditingEp(null);
          setTokenInput('');
          setStatus(t('settings.endpointSaved'));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const saveTokenOnly = async (endpointId, clear = false) => {
        setError('');
        setStatus('');
        try {
          const res = await apiPost('/endpoints/token', { endpointId, token: clear ? '' : tokenInput.trim() });
          await bus.refreshState(true);
          setTokenInput('');
          setEditingEp((prev) => (prev && prev.id === endpointId ? { ...prev, tokenStatus: res.tokenStatus } : prev));
          setStatus(clear ? t('settings.tokenCleared') : t('settings.tokenSaved'));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const handleSelectEndpoint = async (id) => {
        setError('');
        try {
          await apiPost('/endpoints/select', { id });
          bus.rememberConfig({ activeEndpointId: id });
          const curDraft = bus.getSnapshot().sidebarDraft;
          if (curDraft) bus.focusInSidebar({ ...curDraft, endpointId: id }, 'settings');
          await bus.refreshState(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const handleDeleteEndpoint = async (id) => {
        if (confirmDeleteId !== id) {
          setConfirmDeleteId(id);
          return;
        }
        setConfirmDeleteId('');
        setError('');
        try {
          await apiPost('/endpoints/delete', { id });
          await bus.refreshState(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      const handleTestEndpoint = async (id) => {
        setTestingId(id);
        setTestResult(null);
        setError('');
        try {
          const res = await apiPost('/endpoints/test', { endpointId: id });
          setTestResult({ id, ...res });
        } catch (err) {
          setTestResult({ id, ok: false, message: err instanceof Error ? err.message : String(err) });
        } finally {
          setTestingId('');
        }
      };

      const handleSaveGeneral = async () => {
        setError('');
        setStatus('');
        try {
          const saved = await apiPost('/settings/update', { outputDir, defaults, maxConcurrency });
          bus.rememberConfig({ defaults: saved.defaults, maxConcurrency: saved.maxConcurrency });
          await bus.refreshState(true);
          setStatus(t('settings.generalSaved'));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      };

      return h('div', { className: 'nais-section', style: { gap: '12px' } },
        h('div', { className: 'nais-page-head' },
          h('div', { className: 'nais-section', style: { gap: '2px' } },
            h('div', { className: 'nais-page-title' }, t('settings.endpointsTitle')),
            h('div', { className: 'nais-muted' }, t('settings.endpointsSub'))
          ),
          h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: startAddEndpoint }, h(PlusIcon, { size: 12 }), t('settings.addEndpoint'))
        ),
        error ? h('div', { className: 'nais-error', role: 'alert' }, error) : null,
        status ? h('div', { className: 'nais-success', role: 'status' }, status) : null,

        editingEp
          ? h('div', { className: 'nais-item-card', 'data-active': 'true' },
              h('div', { className: 'nais-grid-2' },
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-label' }, t('settings.epName')),
                  h('input', {
                    type: 'text', className: 'nais-input', value: editingEp.name || '',
                    placeholder: t('settings.epNamePlaceholder'),
                    onChange: (e) => setEditingEp((v) => ({ ...v, name: e.target.value })),
                  })
                ),
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-label' }, t('settings.epDesc')),
                  h('input', {
                    type: 'text', className: 'nais-input', value: editingEp.description || '',
                    onChange: (e) => setEditingEp((v) => ({ ...v, description: e.target.value })),
                  })
                )
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('settings.epGenUrl')),
                h('input', {
                  type: 'text', className: 'nais-input', value: editingEp.generateUrl || '',
                  placeholder: 'https://image.novelai.net/ai/generate-image',
                  onChange: (e) => setEditingEp((v) => ({ ...v, generateUrl: e.target.value })),
                })
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('settings.epAccUrl')),
                h('input', {
                  type: 'text', className: 'nais-input', value: editingEp.accountUrl || '',
                  placeholder: 'https://api.novelai.net/user/subscription',
                  onChange: (e) => setEditingEp((v) => ({ ...v, accountUrl: e.target.value })),
                })
              ),
              h('div', { className: 'nais-grid-2' },
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-label' }, t('settings.epAuthHeader')),
                  h('input', {
                    type: 'text', className: 'nais-input', value: editingEp.authHeader ?? 'Authorization',
                    onChange: (e) => setEditingEp((v) => ({ ...v, authHeader: e.target.value })),
                  })
                ),
                h('div', { className: 'nais-field' },
                  h('label', { className: 'nais-label' }, t('settings.epAuthPrefix')),
                  h('input', {
                    type: 'text', className: 'nais-input', value: editingEp.authPrefix ?? 'Bearer ',
                    onChange: (e) => setEditingEp((v) => ({ ...v, authPrefix: e.target.value })),
                  })
                )
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('settings.epToken')),
                h('div', { className: 'nais-row', style: { flexWrap: 'nowrap' } },
                  h('input', {
                    type: 'password', className: 'nais-input', value: tokenInput,
                    placeholder: editingEp.tokenStatus?.configured
                      ? `${t('settings.epTokenSavedPlaceholder')}${editingEp.tokenStatus.masked ? ` (${editingEp.tokenStatus.masked})` : ''}`
                      : t('settings.epTokenPlaceholder'),
                    onChange: (e) => setTokenInput(e.target.value),
                  }),
                  editingEp.id
                    ? h('button', {
                        type: 'button', className: 'nais-btn nais-btn-sm',
                        disabled: !tokenInput.trim(),
                        onClick: () => void saveTokenOnly(editingEp.id, false),
                      }, t('settings.saveToken'))
                    : null,
                  editingEp.id && editingEp.tokenStatus?.configured
                    ? h('button', {
                        type: 'button', className: 'nais-btn nais-btn-sm nais-btn-danger',
                        onClick: () => void saveTokenOnly(editingEp.id, true),
                      }, t('settings.clearToken'))
                    : null
                )
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('settings.epProxy')),
                h('input', {
                  type: 'text', className: 'nais-input', value: editingEp.proxyUrl || '',
                  placeholder: 'http://127.0.0.1:7890',
                  onChange: (e) => setEditingEp((v) => ({ ...v, proxyUrl: e.target.value })),
                })
              ),
              h('div', { className: 'nais-field' },
                h('label', { className: 'nais-label' }, t('settings.epExtraHeaders')),
                h('textarea', {
                  className: 'nais-textarea nais-compact',
                  spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off',
                  value: extraHeadersText,
                  onChange: (e) => setExtraHeadersText(e.target.value),
                })
              ),
              h('div', { className: 'nais-row' },
                h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: () => void saveEndpoint() }, t('settings.saveEndpoint')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => setEditingEp(null) }, t('presets.cancel'))
              )
            )
          : null,

        snap.endpoints.map((ep) => {
          const isActive = snap.activeEndpointId === ep.id;
          const configured = Boolean(ep.tokenStatus?.configured);
          return h('div', { key: ep.id, className: 'nais-item-card', 'data-active': isActive ? 'true' : 'false' },
            h('div', { className: 'nais-row-between' },
              h('div', { className: 'nais-row', style: { gap: '6px' } },
                h('strong', { style: { fontSize: '13px' } }, ep.name),
                isActive ? h('span', { className: 'nais-badge nais-badge-accent' }, h('span', { className: 'nais-status-dot' }), t('settings.activeBadge')) : null,
                h('span', { className: `nais-badge ${configured ? 'nais-badge-ok' : 'nais-badge-warn'}` },
                  h('span', { className: 'nais-status-dot' }),
                  configured ? `${t('settings.tokenConfigured')}${ep.tokenStatus?.masked ? ` (${ep.tokenStatus.masked})` : ''}` : t('settings.tokenMissing')
                )
              ),
              h('div', { className: 'nais-row', style: { gap: '5px' } },
                !isActive
                  ? h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: () => void handleSelectEndpoint(ep.id) }, t('settings.useEndpoint'))
                  : null,
                h('button', {
                  type: 'button', className: 'nais-btn nais-btn-sm',
                  disabled: testingId === ep.id,
                  onClick: () => void handleTestEndpoint(ep.id),
                }, testingId === ep.id ? t('settings.testing') : t('settings.test')),
                h('button', { type: 'button', className: 'nais-btn nais-btn-sm', onClick: () => startEditEndpoint(ep) }, t('presets.edit')),
                ep.id !== 'official'
                  ? h('button', {
                      type: 'button',
                      className: 'nais-btn nais-btn-sm nais-btn-danger',
                      onBlur: () => { if (confirmDeleteId === ep.id) setConfirmDeleteId(''); },
                      onClick: () => void handleDeleteEndpoint(ep.id),
                    }, confirmDeleteId === ep.id ? t('presets.confirmDelete') : t('presets.delete'))
                  : null
              )
            ),
            h('div', { className: 'nais-muted', style: { wordBreak: 'break-all' } }, ep.generateUrl),
            ep.proxyUrl ? h('div', { className: 'nais-muted' }, `Proxy: ${ep.proxyUrl}`) : null,
            testResult && testResult.id === ep.id
              ? h('div', { className: testResult.ok ? 'nais-success' : 'nais-error' }, testResult.message)
              : null
          );
        }),

        h('div', { className: 'nais-item-card', style: { marginTop: '4px' } },
          h('strong', { style: { fontSize: '13px' } }, t('settings.generalTitle')),
          h('div', { className: 'nais-field' },
            h('label', { className: 'nais-label' }, `${t('card.concurrency')} (1–10)`),
            h('select', {
              className: 'nais-select',
              value: maxConcurrency,
              'aria-label': t('card.concurrency'),
              onChange: (e) => setMaxConcurrency(Number(e.target.value)),
            }, Array.from({ length: 10 }, (_, i) => h('option', { key: i + 1, value: i + 1 }, String(i + 1))))
          ),
          h('div', { className: 'nais-field' },
            h('label', { className: 'nais-label' }, t('settings.outputDir')),
            h('input', {
              type: 'text', className: 'nais-input',
              value: outputDir,
              placeholder: snap.defaultOutputDir || 'novelai-outputs/',
              onChange: (e) => setOutputDir(e.target.value),
            })
          ),
          h('div', { className: 'nais-grid' },
            h('div', { className: 'nais-field' },
              h('label', { className: 'nais-muted' }, t('card.model')),
              h(ModelSelector, {
                models: snap.models,
                value: normalizeModelId(defaults.model),
                onChange: (nextModel) => setDefaults((d) => ({ ...d, model: nextModel })),
                t,
                inline: false,
              })
            ),
            h('div', { className: 'nais-field' },
              h('label', { className: 'nais-muted' }, t('card.steps')),
              h('input', {
                type: 'number', min: 1, max: 50, className: 'nais-input',
                value: defaults.steps,
                onChange: (e) => setDefaults((d) => ({ ...d, steps: Number(e.target.value) || 28 })),
              })
            ),
            h('div', { className: 'nais-field' },
              h('label', { className: 'nais-muted' }, t('card.scale')),
              h('input', {
                type: 'number', min: 0, max: 20, step: 0.5, className: 'nais-input',
                value: defaults.scale,
                onChange: (e) => setDefaults((d) => ({ ...d, scale: Number(e.target.value) })),
              })
            ),
            h('div', { className: 'nais-field' },
              h('label', { className: 'nais-muted' }, t('card.sampler')),
              h('select', {
                className: 'nais-select',
                value: defaults.sampler,
                onChange: (e) => setDefaults((d) => ({ ...d, sampler: e.target.value })),
              }, SAMPLERS.map((s) => h('option', { key: s.id, value: s.id }, s.label)))
            )
          ),
          h('div', { className: 'nais-row' },
            h('button', { type: 'button', className: 'nais-btn nais-btn-primary nais-btn-sm', onClick: () => void handleSaveGeneral() }, t('settings.saveGeneral'))
          )
        ),
        h('div', { className: 'nais-item-card' },
          h('strong', { style: { fontSize: '13px' } }, t('waifu2x.title')),
          h('div', { className: 'nais-muted' }, t('waifu2x.subtitle')),
          h('div', { className: 'nais-row', style: { gap: '8px' } },
            h('label', { className: 'nais-row' }, t('waifu2x.noise'),
              h('select', { className: 'nais-select nais-select-inline', value: snap.waifu2xNoise,
                onChange: (e) => void bus.setWaifu2xNoise(Number(e.target.value)).catch((err) => setError(String(err?.message || err))),
              }, [-1, 0, 1, 2].map((noise) => h('option', { key: noise, value: noise }, t(`waifu2x.noise.${noise}`))))),
            h('span', { className: 'nais-badge' }, waifuCache === null ? t('waifu2x.checking') : waifuCache.totalBytes > 0 ? `${t('waifu2x.cache')}: ${(waifuCache.totalBytes / (1024 * 1024)).toFixed(1)} MB` : t('waifu2x.noCache')),
            h('button', { type: 'button', className: 'nais-btn nais-btn-sm', disabled: clearingWaifuCache || waifuBusy, onClick: async () => {
              setClearingWaifuCache(true); setError('');
              try { await apiPost('/waifu2x/clear-cache', {}); setWaifuCache(await apiGet('/waifu2x/status')); }
              catch (err) { setError(String(err?.message || err)); }
              finally { setClearingWaifuCache(false); }
            } }, t('waifu2x.clearCache'))
          )
        )
      );
    }

    // Stable identity and inputs keep a card's workbench mounted while another card is visible.
    function retainWorkbench(entries, draft) {
      const existingKey = draft.id ? [...entries].find(([, entry]) => entry.draft.id === draft.id)?.[0] : null;
      const key = existingKey || draft._workbenchKey || draft.id || '__blank';
      const fingerprint = JSON.stringify([
        draft.id, draft.title, draft.prompt, draft.negativePrompt, draft.characters,
        draft.presetId, draft.applyStylePreset, draft.endpointId, draft.params,
        draft.img2img, draft.preciseRefs, draft.sessionId,
      ]);
      const previous = entries.get(key);
      // A stale navigation to the temporary ID must never undo its successful save.
      if (previous?.sourceId === draft.id && previous.draft.id !== draft.id) return key;
      if (!previous || previous.fingerprint !== fingerprint) entries.set(key, { draft, fingerprint, sourceId: previous?.sourceId });
      return key;
    }

    function rebindWorkbench(entries, key, saved) {
      const previous = entries.get(key);
      if (!previous) return;
      const sourceId = previous.sourceId || previous.draft.id;
      const draft = { ...previous.draft, ...saved, _syncRev: previous.draft._syncRev, _workbenchKey: key };
      retainWorkbench(entries, draft);
      entries.get(key).sourceId = sourceId;
    }

    // --- Studio Workbench Page (shared by Left-Sidebar global main panel & Right-Sidebar tab) ---
    function createSidebarBody(bus, { isMainPage = false } = {}) {
      return function NovelAiSidebarBody(props) {
        const { t, useTabInfo } = props;
        const tabInfo = typeof useTabInfo === 'function' ? useTabInfo() : null;
        const snap = useStudioBus(bus);
        const [lightboxImg, setLightboxImg] = useState(null);
        const workbenchesRef = useRef(new Map());
        const navParams = tabInfo?.tab?.navigation?.params;
        const navRev = tabInfo?.tab?.navigation?.revision;

        // Refresh latest gallery / presets / endpoints whenever panel mounts or becomes active
        useEffect(() => {
          bus.refreshIfStale(500);
          if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined;
          const onFocus = () => bus.refreshIfStale(400);
          window.addEventListener('focus', onFocus);
          return () => window.removeEventListener('focus', onFocus);
        }, [bus]);

        useEffect(() => {
          if (navParams?.tab) {
            bus.update({ sidebarTab: navParams.tab });
          }
          if (navParams?.draftId && !navParams?.preferLocal) {
            void bus.fetchDraft(navParams.draftId).then((res) => {
              if (res?.draft) bus.focusInSidebar(res.draft, navParams.tab || 'studio');
            });
          }
        }, [navRev]);

        const activeTab = snap.sidebarTab || 'studio';
        const setActiveTab = (tab) => {
          bus.update({ sidebarTab: tab });
          if (tab === 'gallery' || tab === 'presets' || tab === 'settings') {
            void bus.refreshState(true);
          }
        };

        const blankDraft = useMemo(() => ({
          id: '',
          title: '',
          prompt: '',
          negativePrompt: '',
          characters: [],
          presetId: snap.activePresetId,
          applyStylePreset: snap.applyStylePreset !== false,
          endpointId: snap.activeEndpointId,
          params: snap.defaults,
        }), [snap.activePresetId, snap.applyStylePreset, snap.activeEndpointId, snap.defaults]);

        const sidebarDraft = snap.sidebarDraft || blankDraft;
        const activeWorkbenchKey = retainWorkbench(workbenchesRef.current, sidebarDraft);

        const handleOpenSidebarTab = (draft, tab) => {
          bus.focusInSidebar(draft, tab);
        };

        const handleLoadHistoryItem = (item) => {
          const nextParams = { ...(item.params || snap.defaults), seed: 0 };
          const nextPresetId = item.presetId || snap.activePresetId;
          const nextApply = item.applyStylePreset !== false;
          const nextEndpointId = item.endpointId || snap.activeEndpointId;
          bus.rememberConfig({
            activePresetId: nextPresetId,
            applyStylePreset: nextApply,
            activeEndpointId: nextEndpointId,
            defaults: nextParams,
          });
          bus.focusInSidebar({
            id: `remix-${item.id}`,
            title: item.title || '',
            prompt: item.prompt || '',
            negativePrompt: item.negativePrompt || '',
            characters: item.characters || [],
            presetId: nextPresetId,
            applyStylePreset: nextApply,
            endpointId: nextEndpointId,
            params: nextParams,
          }, 'studio');
        };

        const handleApplyPreset = (preset) => {
          const nextApply = preset.id !== 'none';
          const nextParams = { ...(sidebarDraft.params || snap.defaults), ...(preset.paramOverrides || {}) };
          bus.rememberConfig({
            activePresetId: preset.id,
            applyStylePreset: nextApply,
            defaults: nextParams,
          });
          bus.focusInSidebar({
            ...sidebarDraft,
            presetId: preset.id,
            applyStylePreset: nextApply,
            params: nextParams,
          }, 'studio');
        };

        const navItems = [
          { id: 'studio', label: t('tabs.studio'), icon: SparklesIcon, count: null },
          { id: 'presets', label: t('tabs.presets'), icon: PaletteIcon, count: snap.presets.length },
          { id: 'gallery', label: t('tabs.gallery'), icon: GalleryIcon, count: snap.history.length },
          { id: 'settings', label: t('tabs.settings'), icon: PlugIcon, count: null },
        ];

        return h('div', {
          className: 'nais-sidebar-root',
          'data-main': isMainPage ? 'true' : 'false',
          'data-privacy': snap.privacyBlur ? 'true' : 'false',
        },
          h('div', { className: 'nais-sidebar-top' },
            h('div', { className: 'nais-segmented', role: 'tablist' },
              navItems.map((item) => h('button', {
                key: item.id,
                type: 'button',
                role: 'tab',
                'aria-selected': activeTab === item.id,
                className: 'nais-nav-tab',
                'data-active': activeTab === item.id ? 'true' : 'false',
                onClick: () => setActiveTab(item.id),
              },
                h(item.icon, { size: 13 }),
                item.label,
                item.count !== null ? h('span', { className: 'nais-tab-count' }, item.count) : null
              ))
            ),
            h('div', { className: 'nais-row', style: { gap: '10px' } },
              h(ToggleSwitch, { checked: Boolean(snap.privacyBlur), onChange: (v) => bus.setPrivacyBlur(v), label: t('card.privacyBlur') }),
              activeTab === 'studio' && (snap.recentDrafts || []).length > 0
                ? h('select', {
                    className: 'nais-select nais-select-inline',
                    style: { maxWidth: '185px' },
                    value: snap.recentDrafts.some((d) => d.id === sidebarDraft.id) ? sidebarDraft.id : '',
                    'aria-label': t('card.recentDrafts'),
                    onChange: (e) => {
                      const id = e.target.value;
                      if (!id) return;
                      void bus.fetchDraft(id).then((res) => {
                        if (res?.draft) bus.focusInSidebar(res.draft, 'studio');
                      });
                    },
                  },
                    h('option', { value: '' }, `${t('card.recentDrafts')} (${snap.recentDrafts.length})`),
                    snap.recentDrafts.map((d) => h('option', { key: d.id, value: d.id },
                      `${d.source === 'antigravity' ? '[AGY] ' : ''}${d.title || d.promptPreview || t('card.unnamedDraft')}${d.imageCount > 0 ? ` (${d.imageCount})` : ''}`
                    ))
                  )
                : null,
              activeTab === 'studio'
                ? h('button', {
                    type: 'button',
                    className: 'nais-btn nais-btn-sm',
                    onClick: () => bus.focusInSidebar({ ...blankDraft, id: `blank-${Date.now()}` }, 'studio'),
                  }, t('card.newBlank'))
                : null
            )
          ),
          h('div', { className: 'nais-sidebar-scroll' },
            // Keep Studio mounted while switching tabs so unsaved prompts, parameters, and active generations are never lost
            h('div', {
              className: 'nais-section',
              style: { gap: '10px', display: activeTab === 'studio' ? 'flex' : 'none' },
            },
              [...workbenchesRef.current].map(([key, entry]) => h('div', {
                key, style: { display: key === activeWorkbenchKey ? 'contents' : 'none' },
              }, h(PromptWorkbench, {
                bus,
                t,
                openSidebar: handleOpenSidebarTab,
                initialDraft: entry.draft,
                initialImages: entry.draft.id ? (snap.draftImages[entry.draft.id] || []) : [],
                mode: 'sidebar',
                isActive: key === activeWorkbenchKey,
                onDraftSaved: (saved) => rebindWorkbench(workbenchesRef.current, key, saved),
                onOpenLightbox: setLightboxImg,
              })))
            ),
            activeTab === 'presets'
              ? h(PresetsPanel, { bus, t, onApplyPreset: handleApplyPreset, onOpenLightbox: setLightboxImg })
              : null,
            activeTab === 'gallery'
              ? h(GalleryPanel, { bus, t, onLoadToStudio: handleLoadHistoryItem, onOpenLightbox: setLightboxImg })
              : null,
            activeTab === 'settings'
              ? h(SettingsPanel, { bus, t })
              : null
          ),
          h(Lightbox, { image: lightboxImg, onClose: () => setLightboxImg(null), t, bus, privacyBlur: snap.privacyBlur })
        );
      };
    }

    // --- Left Sidebar Navigation Icon ---
    function LeftNavIcon() {
      return h(StudioIcon, { size: 16 });
    }

    return {
      name: 'novelai-studio-client',
      inject: ['slots', 'locale'],
      apply(ctx) {
        const bus = createStudioBus();
        ctx.effect(() => () => bus.dispose(), 'novelai-studio: bus');

        ctx.effect(() => ctx.locale.register(NS, DICTS), 'novelai-studio: locale');

        ctx.effect(() => {
          if (typeof document === 'undefined') return () => {};
          const style = document.createElement('style');
          style.dataset.plugin = PLUGIN_ID;
          style.textContent = STYLE_CSS;
          const { dataset } = document.documentElement;
          const syncPrivacy = () => {
            const value = bus.getSnapshot().privacyBlur ? 'true' : 'false';
            if (dataset.naisPrivacy !== value) dataset.naisPrivacy = value;
          };
          syncPrivacy();
          const unsubscribe = bus.subscribe(syncPrivacy);
          document.head.appendChild(style);
          return () => {
            unsubscribe();
            delete dataset.naisPrivacy;
            style.remove();
          };
        }, 'novelai-studio: styles');

        const loadIntoWorkbench = (draft, tab = 'studio', images = null) => {
          if (draft) {
            if (draft.id && Array.isArray(images) && images.length > 0) {
              bus.setDraftLocal(draft.id, draft, images);
            }
            bus.focusInSidebar(draft, tab);
          } else {
            bus.update({ sidebarTab: tab });
          }
          void bus.refreshState(true);
        };

        const openSidebar = (draft, tab = 'studio', images = null) => {
          loadIntoWorkbench(draft, tab, images);
          const sr = ctx.get('sidebarRight');
          if (sr && typeof sr.openTab === 'function') {
            try {
              sr.openTab(TAB_KIND, { params: { tab, draftId: draft?.id, preferLocal: Boolean(draft) } });
              return;
            } catch (err) {
              console.warn('[novelai-studio] openTab failed:', err);
            }
          }
          const layout = ctx.get('layout');
          if (layout && typeof layout.selectPanel === 'function') {
            try { layout.selectPanel(TAB_KIND); } catch {}
          }
        };

        const openFullStudio = (draft, tab = 'studio', images = null) => {
          loadIntoWorkbench(draft, tab, images);
          const layout = ctx.get('layout');
          if (layout && typeof layout.selectPanel === 'function') {
            try {
              layout.selectPanel(TAB_KIND);
              return;
            } catch (err) {
              console.warn('[novelai-studio] selectPanel failed:', err);
            }
          }
          openSidebar(draft, tab, images);
        };

        // 1. Compact 1-line tool rows inside the folded thinking/tool-call area
        const ToolRow = createToolView(bus);
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
          { name: 'tool.call.toolview', key: 'novelai_compose', locale: NS },
          ToolRow
        ));
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
          { name: 'tool.call.toolview', key: 'novelai_generate', locale: NS },
          ToolRow
        ));

        // 1b. Clean action card below the assistant's closing reply (outside collapsed thinking block)
        ctx.inject(['uiConversation'], (scope) => {
          scope.uiConversation.events.register(novelAiTurnDefinition);
          const TurnTail = createTurnTail(bus, openSidebar, openFullStudio, UpscaleButton);
          const InlineCard = createInlineCard(bus, TurnTail);
          scope.effect(() => scope.slots.inject('conversation.chat.markdown.fence', () => scope.slots.register(
            { name: 'conversation.chat.markdown.fence', id: `${PLUGIN_ID}/inline-card`, key: 'novelai', locale: NS },
            InlineCard
          )), 'novelai-studio: inline card');
          scope.effect(() => scope.slots.inject('conversation.chat.turnTail', () => scope.slots.register(
            { name: 'conversation.chat.turnTail', id: PLUGIN_ID, order: 15, locale: NS },
            TurnTail
          )), 'novelai-studio: turn tail');
        });

        // 2. Left-sidebar navigation item + full-page main panel (beside Plugins, Market, Schedule)
        const tGlobal = ctx.locale.bind(NS);
        const MainPanelBody = createSidebarBody(bus, { isMainPage: true });
        ctx.slots.inject('main', () => ctx.slots.register(
          { name: 'main', key: TAB_KIND, locale: NS },
          MainPanelBody
        ));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
          { name: 'sidebar.panellist', id: TAB_KIND, order: 25, locale: NS, label: () => tGlobal('brand.title') },
          LeftNavIcon
        ));

        // 3. Right-sidebar Studio tab + guide card (for side-by-side editing beside a conversation)
        ctx.inject(['sidebarRight', 'sidebarRightTabs'], (scope) => {
          const t = scope.locale.bind(NS);
          scope.effect(() => scope.sidebarRightTabs.register({
            id: PLUGIN_ID,
            kind: TAB_KIND,
            priority: 'extension',
            keepMounted: true,
            title: () => t('brand.short'),
            guide: [{
              id: 'studio',
              order: 45,
              title: () => t('brand.title'),
              description: () => t('brand.desc'),
              icon: GuideArtwork,
            }],
          }), 'novelai-studio: sidebar tab type');

          const SidebarBody = createSidebarBody(bus, { isMainPage: false });
          scope.effect(() => scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register(
            { name: 'sidebar.right.pane.tab', key: PLUGIN_ID, locale: NS },
            SidebarBody
          )), 'novelai-studio: sidebar body');
        });
      },
    };
  },
});
