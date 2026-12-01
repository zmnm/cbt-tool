/**
 * 界面文案字典：以中文为基准结构，日文 / 英文保持完全相同的键。
 * 仅放「界面」文案；模型回复的语言由 lib/language.ts 的语言指令控制。
 */
const zh = {
  meta: {
    title: "CBT 认知概念化助手",
    description:
      "面向心理咨询师与督导师的 CBT 认知概念化辅助工具，包含「思维梳理」与「舒心闲谈」两种模式。",
    reparentingTitle: "舒心闲谈",
    reparentingDescription:
      "舒心闲谈：以理想父母般的无条件接纳，先接住情绪，再用温和的苏格拉底式提问陪你觉察自动思维与核心信念。",
  },
  nav: {
    aria: "功能模式切换",
    brand: "内在工作空间",
    cbt: "思维梳理",
    reparenting: "舒心闲谈",
    dataLocal: "数据仅存本机",
    languageAria: "切换界面语言",
    languageMenu: "选择语言",
  },
  password: {
    title: "请输入访问密码",
    description: "密码用于防止链接泄露后被他人盗用额度，仅保存在本机浏览器。",
    label: "访问密码",
    placeholder: "请输入管理员提供的密码",
    show: "显示密码",
    hide: "隐藏密码",
    submit: "进入工具",
    cancel: "取消",
    footnote: "本工具仅用于心理教育与督导辅助，不替代专业诊断与治疗。",
  },
  cbt: {
    init: "正在初始化工作区…",
    title: "CBT 认知概念化助手",
    subtitle: "督导师视角 · 结构化概念化 · 数据仅存本机",
    sessionFlow: {
      title: "CBT 会谈流程",
      aria: "CBT 完整会谈流程向导",
      stagesAria: "CBT 会谈的五个阶段",
      stageLabel: "阶段",
      close: "收起阶段提示",
      objective: "本阶段核心目标",
      scripts: "可直接参考的开场 / 过渡话术",
      copy: "复制这句",
      copied: "已复制",
      copyFailed: "复制失败",
      stages: {
        checkIn: {
          name: "破冰与评估",
          short: "破冰",
          focus: "情绪核对 · 安全感建立",
          goal: "先建立安全感并核对当下情绪，让来访者感到被理解、愿意继续深入。",
          prompts: [
            "今天过来路上还顺利吗？如果给此刻的情绪打个 0 到 100 的分，大概是多少？",
            "开始之前想先确认一下：今天我们怎样合作，会让你觉得更安全、更自在？",
          ],
        },
        agenda: {
          name: "议程设置",
          short: "议程",
          focus: "聚焦今日最想解决的一个困扰",
          goal: "从多个困扰中聚焦今天最想解决的一个具体问题，并明确今天谈完希望带走什么。",
          prompts: [
            "今天时间有限，如果只选一个最想在今天处理的具体困扰，你会选哪一个？",
            "这个问题谈到什么程度，你会觉得今天这次谈话是值得的？",
          ],
        },
        formulation: {
          name: "概念化与深挖",
          short: "概念",
          focus: "情景-想法-情绪-行为 · 核心信念",
          goal: "把情景、想法、情绪、身体反应和行为串起来，并一起形成关于核心信念的假设。",
          prompts: [
            "那一刻，你脑海里最先冒出来的那句话是什么？尽量用当时的原话。",
            "如果这个想法是真的，它说明你是一个怎样的人，或者这个世界是怎样的？",
          ],
        },
        intervention: {
          name: "认知松动与干预",
          short: "干预",
          focus: "苏格拉底提问 · 替代视角",
          goal: "用苏格拉底提问和替代视角，帮助来访者把自动思维当作假设而不是事实来检验。",
          prompts: [
            "如果这个想法 100% 是真的，支持它的证据有哪些？有没有一些细节说明它可能不完全是事实？",
            "如果是你很信任的朋友遇到同样的情况、有同样的想法，你会怎么对他说？",
          ],
        },
        homework: {
          name: "家庭作业与总结",
          short: "作业",
          focus: "行为实验 · 带走收获",
          goal: "一起设计一个可执行的行为实验，并确认今天带走的收获和下次会谈前的约定。",
          prompts: [
            "下次会谈前，有没有一个很小、可以试着做的行动？你打算什么时候、在哪里、做多久？",
            "今天聊下来，你最想带走的一个收获是什么？如果用一句话说，会是什么？",
          ],
        },
      },
    },
    historyLabel: "历史",
    password: "密码",
    passwordAria: "设置访问密码",
    privacyTitle: "隐私脱敏提醒：",
    privacyBody:
      "请隐去姓名、单位、住址、联系方式等可识别信息。文字内容仅发送至你配置的模型服务，历史记录只保存在本机浏览器；语音识别由浏览器提供，详见输入区说明。",
    materialTitle: "脱敏临床材料",
    materialSubtitle: "结构化填写，或直接粘贴杂乱的录音转写",
    fillExample: "填入示例",
    clear: "清空",
    inputModeAria: "输入模式",
    guidedTab: "结构化引导",
    freeTab: "自由口述 / 长文",
    speechStart: "语音输入",
    speechStop: "停止语音输入",
    speechAppendTo: "识别结果将追加到「{field}」",
    speechListeningTo: "正在聆听，结果追加到「{field}」",
    speechInterim: "识别中：{text}",
    speechWaiting: "请开始说话，停顿后会自动续听…",
    speechPrivacy:
      "语音识别由浏览器提供，音频可能上传至浏览器厂商服务器；敏感内容建议手动输入。",
    situationLabel: "触发情景",
    situationHint: "时间、地点、谁说了 / 做了什么",
    situationPlaceholder:
      "如：上周四上午部门周会，我汇报到一半，看到领导皱眉、同事低头看手机。",
    thoughtsLabel: "自动思维",
    thoughtsHint: "那一瞬间最害怕或最确信的一句话",
    thoughtsPlaceholder: "如：我又搞砸了／他们一定觉得我很水／下次肯定被优化。",
    emotionsLabel: "情绪与身体反应",
    emotionsHint: "点选情绪 · 拖动强度 · 写身体感受",
    emotionChipsAria: "选择当前的情绪标签，可多选",
    emotionChipsHint: "可多选",
    emotionOptions: {
      anxiety: "焦虑",
      wronged: "委屈",
      anger: "愤怒",
      helplessness: "无力",
      shame: "羞耻",
    },
    intensityLabel: "情绪强度",
    intensityHint: "0 = 轻微波动，100 = 强烈到难以承受",
    intensityValue: "{value} / 100",
    intensityLow: "0 轻微",
    intensityHigh: "100 极强",
    intensityHighHint: "≥80：AI 会先安抚情绪，再做认知工作",
    bodyLabel: "身体感受",
    bodyHint: "身体哪里在反应",
    bodyPlaceholder: "如：手心出汗、心跳加快、肩颈发紧、胃部发紧、连续失眠。",
    behaviorsLabel: "行为反应（当时 / 事后）",
    behaviorsHint: "逃避、讨好、发脾气还是反复确认？",
    behaviorsPlaceholder:
      "如：会上草草结束汇报；会后反复回看聊天记录、反复确认措辞；不敢表达不同意见，先讨好对方；回家后对家人发脾气。",
    pastContext: {
      toggle: "补充深层背景（选填：过去类似经历 / 童年印记）",
      label: "深层背景",
      added: "已补充",
      hint: "这种熟悉的感觉让你想起了以前（或小时候）的哪件事？当时身边重要的人是怎么对待你的？",
      placeholder:
        "选填。例如：小学时一次考试没考好，被父亲当众说「你怎么这么没用」……",
    },
    freeLabel: "自由口述",
    freePlaceholder:
      "直接粘贴杂乱的对话记录、语音转写或口语流水账即可，无需整理。例如：唉我也不知道从哪说起，就是上周开会的时候……（模型会先剥离噪音，再提炼情境、自动思维与信念）",
    guidedHint:
      "按四步填写，覆盖情境、想法、情绪与身体、行为五类信息；不确定的项可留空，模型会标注「待澄清」",
    freeHint: "无需整理，越具体越好：情境、原话、情绪强度、身体感受、行为",
    analyze: "开始 CBT 结构化分析",
    analyzing: "正在生成认知概念化…",
    disclaimer: "结果由大模型生成，仅作教学与督导辅助，不替代临床诊断。",
    fabTitle: "箭头向下 / 苏格拉底深挖",
    fabSubtitle: "随时深挖一句自动思维",
    fabAria: "打开箭头向下与苏格拉底深挖工作台",
    example: {
      situation: "上周四上午部门周会，我汇报到一半，看到领导皱眉、同事低头看手机。",
      thoughts: "我又搞砸了；他们一定觉得我很水；下次一定会被优化。",
      bodyReactions: "手心出汗、心跳加快、肩颈发紧、连续失眠。",
      behaviors:
        "汇报草草结束；会后反复回看聊天记录，回避在群里发言；周末反复改 PPT。",
      pastContext:
        "小时候一次考试没考好，父亲当众说「你怎么这么没用」，和这次汇报前的感觉很像。",
      complaint: `来访者，女，29 岁，互联网公司产品经理（已脱敏）。近三个月反复失眠、心悸，担心自己在周会上汇报时「说错话被看穿能力不行」。
情境：上周四部门周会，汇报到一半看到领导皱眉、同事低头看手机。
自动思维：「我又搞砸了」「他们一定觉得我很水」「下次一定会被优化」。
情绪：焦虑 85 分，羞耻 70 分；身体：手心出汗、心跳加快、肩颈发紧。
行为：匆匆结束汇报，会后反复回看聊天记录，回避在群里发言，周末反复改 PPT。
深层背景：小时候一次考试没考好，父亲当众说「你怎么这么没用」，和这次汇报前的感觉很像。`,
    },
    complaintSections: {
      situation: "触发情景（发生了什么）",
      thoughts: "自动思维（脑海里闪过的念头）",
      emotions: "情绪与身体反应",
      emotionTags: "情绪标签",
      intensity: "情绪强度",
      body: "身体感受",
      behaviors: "行为反应（当时或事后怎么应对的）",
      pastContext: "深层背景（过去类似经历 / 童年印记）",
    },
    errors: {
      minGuided:
        "请至少填写 {min} 个字：先描述发生了什么，再补充当时的想法、情绪与行为反应。",
      minFree: "请至少输入 {min} 个字，描述具体情境、想法与感受。",
      tooLong: "内容过长（当前 {length} 字），请精简到 {max} 字以内后重试。",
      analyzeFailed: "分析失败，请稍后重试。",
      emptyResult: "模型返回内容为空，请补充更详细的情境与想法后重试。",
      network: "网络请求失败，请检查网络连接后重试。",
      password: "密码错误，请重新输入。",
    },
    toast: {
      copied: "已复制到剪贴板",
      copiedAll: "已复制完整笔记",
      nothing: "暂无可复制的内容",
      copyFailed: "复制失败，请手动选择文本复制",
    },
    loading: {
      title: "正在进行认知概念化…",
      hint: "通常需要 10–30 秒，请保持页面开启",
    },
    empty: {
      title: "等待生成概念化",
      body: "按引导填写四段信息（触发情景、自动思维、情绪与身体反应、行为反应），或直接粘贴杂乱的语音转写，再点击「开始 CBT 结构化分析」。模型会先清理口语噪音，再输出以下内容。",
      sections: ["触发事件", "自动思维", "认知扭曲", "中间信念", "核心信念", "治疗策略"],
    },
    history: {
      title: "历史记录",
      subtitle: "仅保存在本机浏览器 · 最多保留 {limit} 条",
      backdropAria: "关闭历史记录",
      closeAria: "关闭",
      empty: "还没有历史记录",
      emptyHint: "完成一次分析后会自动保存在这里",
      view: "查看概念化",
      deleteAria: "删除这条记录",
      confirmClear: "确认清空全部",
      cancel: "取消",
      clearAll: "清空全部历史",
    },
    result: {
      kicker: "Cognitive Conceptualization",
      title: "结构化认知概念化",
      generatedAt: "生成于 {time}",
      copyAll: "复制全部",
      copied: "已复制",
      modelPath: "认知模型路径",
      modelHint: "CBT 模型",
      behaviorCycle: "行为恶性循环",
      behaviorCycleHint: "短期缓解 → 长期维持",
      behaviorCycleEmpty:
        "尚未识别出明确的行为恶性循环，可补充当时与事后的具体应对动作。",
      behaviorSuggestions: "行为改变建议",
      behaviorSuggestionsBadge: "对应行为链",
      trigger: "触发事件",
      triggerHint: "情境线索",
      triggerEmpty: "未识别到明确的触发事件，可在主诉中补充时间、地点、人物与具体事件。",
      thoughts: "自动思维",
      thoughtCount: "{count} 条",
      thoughtsEmpty: "未识别到自动思维。",
      deepDive: "🎯 深挖此思维",
      distortions: "认知扭曲",
      distortionCount: "{count} 项",
      distortionsEmpty: "未识别到典型认知扭曲。",
      intermediate: "中间信念",
      intermediateHint: "规则 / 态度 / 假设",
      intermediateEmpty: "未识别到中间信念。",
      core: "核心信念",
      coreFocus: "重点关注",
      coreEmpty: "尚未形成明确的核心信念，可继续使用向下箭头技术向下探索。",
      coreHint:
        "核心信念常以「我……」「他人……」「世界……」的绝对化陈述出现，是长程干预的核心靶点。",
      historicalLink: "历史溯源（童年印记）",
      historicalLinkHint: "旧创伤如何在当下被触发",
      strategies: "下一步行动指南",
      strategiesBadge: "干预建议",
      goal: "目标：{goal}",
      questions: "提问示例",
      copyQuestionToast: "已复制该提问",
      copyQuestionAria: "复制这句提问",
      strategiesEmpty: "未生成行动建议，请补充情绪、行为与信念相关信息后重试。",
      footnote: "以上为基于描述生成的假设性概念化，需在会谈中与来访者共同验证与修正。",
    },
    socratic: {
      title: "箭头向下 · 苏格拉底深挖",
      subtitle: "独立工作台 · 不覆盖主页面的分析结果",
      closeAria: "关闭深挖工作台",
      close: "关闭",
      stepLabel: "Step 01 · 锁定想法",
      thoughtTitle: "输入一句具体的自动思维",
      standalone: "可独立使用",
      thoughtLabel: "自动思维（NAT）",
      thoughtPlaceholder: "如：这次汇报搞砸了，领导一定觉得我能力不行。",
      thoughtHint: "尽量保留第一人称原话，越具体越容易向下推演",
      contextLabel: "背景情境（可选）",
      contextPlaceholder: "如：周会汇报时看到领导皱眉，同事低头看手机；之后一直心慌。",
      contextHint: "不填也可以，模型会只基于这句想法做假设性推演",
      submit: "开始箭头向下 + 苏格拉底深挖",
      submitting: "正在逐层深挖…",
      privacy: "仅发送本句自动思维与背景至模型服务；独立推演，不修改主页面结果。",
      inputChanged:
        "输入已修改，下方结果仍对应上一次提交；再次点击上方按钮可以生成新结果。",
      introTitle: "一句想法，往下走四层",
      introBody:
        "工作台会把表层自动思维逐层追问到中间规则与核心信念，再准备 5 组可以直接说出口的苏格拉底提问。",
      introCard1Label: "01 · DOWNWARD ARROW",
      introCard1Text: "自动思维 → 表层担忧 → 中间规则 → 核心信念",
      introCard2Label: "02 · SOCRATIC",
      introCard2Text: "每组包含提问话术与预期的认知松动反馈",
      introCard3Label: "03 · BALANCED THOUGHT",
      introCard3Text: "一句不盲目乐观的理性替代思维",
      introCard4Label: "04 · COPING",
      introCard4Text: "2-3 条认知与行为层面的具体应对方式",
      dimensions: ["寻找证据", "替代性解释", "去灾难化", "双重标准法", "实用性评估"],
      loadingTitle: "正在沿着箭头向下走…",
      loadingHint: "先找中间规则，再靠近核心信念，通常需要 15–30 秒",
      resultKicker: "Deep Dive Result",
      resultTitle: "深挖结果",
      resultBackground: "背景：{context}",
      resultGeneratedAt: "生成于 {time}",
      read: "🔊 语音朗读",
      stopRead: "停止朗读",
      copy: "复制记录",
      copied: "已复制",
      copyToast: "已复制本次深挖记录",
      timelineTitle: "向下箭头时间轴",
      timelineBadge: "↓ 层层追问",
      coreLayer: "底层核心层",
      followUp: "↓ 继续追问：{question}",
      questionsTitle: "苏格拉底式提问与预期反馈",
      questionCount: "{count} 组",
      expectedFeedback: "预期松动 / 理性视角",
      questionsEmpty: "本次未生成苏格拉底提问，可以补充一点背景情境后重试。",
      balancedTitle: "理性替代思维",
      balancedBadge: "带走这一句",
      balancedEmpty: "本次未生成理性替代思维，可以换一种更具体的自动思维后重试。",
      copingTitle: "推荐应对方式",
      copingBadge: "认知 + 行为",
      copingEmpty: "本次未生成具体应对方式，可以补充一点背景情境后重试。",
      footnote:
        "本结果由 AI 生成，仅作教学与督导辅助；向下箭头链与核心信念均为待验证假设，需在会谈中与来访者共同修正。",
      fallbackLayer: "表层自动思维",
      errors: {
        minThought: "请至少填写 {min} 个字的具体自动思维。",
        thoughtTooLong: "自动思维过长，请精简到 {max} 字以内。",
        contextTooLong: "背景情境过长，请精简到 {max} 字以内。",
        failed: "深挖失败，请稍后重试。",
        emptyResult: "模型返回的深挖内容为空，请换一种更具体的自动思维后重试。",
        network: "网络请求失败，请检查网络连接后重试。",
        password: "密码错误，请重新输入。",
      },
    },
  },
  reparenting: {
    init: "正在为你留一盏小灯…",
    title: "舒心闲谈",
    newChat: "开启新对话",
    newChatShort: "新对话",
    password: "密码",
    passwordAria: "设置访问密码",
    welcome: "你来了呀。今天不管发生了什么，都可以慢慢说给我听。",
    starters: ["今天真的好累。", "我被领导说了，心里堵得慌。", "我不知道自己怎么了。"],
    inputLabel: "输入想说的话",
    placeholder: "说一句就好，我在听…",
    sendAria: "发送",
    typing: "正在回复",
    userAvatar: "我",
    retry: "重试",
    errors: {
      tooLong: "一次说 {max} 字以内就好，慢慢来。",
      failed: "刚刚没接住你的话，再试一次好吗？",
      emptyReply: "这次没有收到回复，再发一次试试？",
      network: "网络好像有点不稳，再试一次好吗？",
      emptyHistory: "再说一句吧，我在听。",
      password: "密码错误，请重新输入。",
      confirmNewChat: "开启新对话后，当前聊天记录会从本机清空。要重新开始吗？",
    },
  },
  speechRecognition: {
    notAllowed: "麦克风权限被拒绝。请在浏览器的站点设置中允许麦克风后重试。",
    serviceNotAllowed:
      "浏览器未允许使用语音识别服务，请检查系统或浏览器权限，或改用 Chrome / Edge / Safari。",
    audioCapture: "没有检测到可用的麦克风，请检查设备连接后重试。",
    network: "语音识别需要联网，请检查网络后重试。",
    languageNotSupported: "当前浏览器不支持所选语言的语音识别，请改用文字输入。",
    fallback: "语音识别出错，请稍后重试或改用文字输入。",
    unsupported:
      "当前浏览器不支持语音输入。建议使用 Chrome、Edge 或 Safari（需 HTTPS 或 localhost），也可以直接手动输入文字。",
    stopped: "语音识别已停止，请重新点击「语音输入」继续。",
    startFailed: "无法启动语音输入，请检查麦克风权限后重试。",
  },
  speechSynthesis: {
    unsupported:
      "当前浏览器不支持语音朗读。建议使用 Chrome、Edge 或 Safari，也可以直接阅读文字。",
    empty: "暂时没有可朗读的内容。",
    interrupted: "语音朗读中断了，你可以再点一次朗读按钮。",
    startFailed: "无法启动语音朗读，请检查浏览器设置后重试。",
  },
};

const ja: Dictionary = {
  meta: {
    title: "CBT 認知概念化アシスタント",
    description:
      "臨床心理士・スーパーバイザー向けの CBT 認知概念化サポートツール。「思考の整理」と「ほっと雑談」の 2 モードを備えています。",
    reparentingTitle: "ほっと雑談",
    reparentingDescription:
      "ほっと雑談：理想の親のような無条件の受け止めで、まず感情を受け止め、やさしいソクラテス式の問いかけで自動思考と核心信念に気づくお手伝いをします。",
  },
  nav: {
    aria: "モード切替",
    brand: "内なる作業スペース",
    cbt: "思考の整理",
    reparenting: "ほっと雑談",
    dataLocal: "データは端末内のみ",
    languageAria: "表示言語を切り替える",
    languageMenu: "言語を選択",
  },
  password: {
    title: "アクセスパスワードを入力",
    description:
      "リンクが漏れたときに第三者が利用しないためのパスワードです。この端末のブラウザにのみ保存されます。",
    label: "アクセスパスワード",
    placeholder: "管理者から届いたパスワードを入力",
    show: "パスワードを表示",
    hide: "パスワードを隠す",
    submit: "ツールを開く",
    cancel: "キャンセル",
    footnote:
      "このツールは心理教育とスーパービジョンの補助を目的としており、専門的な診断や治療の代わりにはなりません。",
  },
  cbt: {
    init: "作業スペースを準備しています…",
    title: "CBT 認知概念化アシスタント",
    subtitle:
      "スーパーバイザーの視点 · 構造化された概念化 · データは端末内のみ",
    sessionFlow: {
      title: "CBT セッションの流れ",
      aria: "CBT セッション全体の流れガイド",
      stagesAria: "CBT セッションの 5 つの段階",
      stageLabel: "段階",
      close: "この段階のヒントを閉じる",
      objective: "この段階の目的",
      scripts: "そのまま使える導入・つなぎの言葉",
      copy: "この言葉をコピー",
      copied: "コピーしました",
      copyFailed: "コピー失敗",
      stages: {
        checkIn: {
          name: "導入とアセスメント",
          short: "導入",
          focus: "感情の確認 · 安心感の形成",
          goal: "安心して話せる関係を築きながら、今のお気持ちと状態を丁寧に確認する。",
          prompts: [
            "本日はお越しいただきありがとうございます。ここにいらっしゃるまで、いかがでしたか。今のお気持ちを 0〜100 の数字で表すと、どのくらいでしょうか。",
            "始める前に一つ確認させてください。今日はどのように進めると、少し安心して話していただけますか。",
          ],
        },
        agenda: {
          name: "アジェンダ設定",
          short: "議題",
          focus: "今日いちばん扱いたい一つの困りごと",
          goal: "いくつかある困りごとの中から、今日いちばん扱いたい具体的なテーマを一つに絞り、今日のゴールを共有する。",
          prompts: [
            "今日はお時間が限られていますので、その中で「今日ここで扱えれば一番よかった」と思えることを一つ選ぶとすれば、どれでしょうか。",
            "そのテーマについて、今日の終わりにどんな状態になっていたら「話してよかった」と感じられそうでしょうか。",
          ],
        },
        formulation: {
          name: "概念化と深掘り",
          short: "概念",
          focus: "場面・思考・感情・行動 · 核心信念",
          goal: "場面、自動思考、感情、身体反応、行動をつなげて整理し、根底にある信念の仮説を一緒に立てる。",
          prompts: [
            "そのとき、頭の中に最初に浮かんだ言葉は何でしたか。できれば、そのときの言葉のまま教えてください。",
            "もしその考えが本当だとしたら、それはあなた自身について、あるいは世の中について、どんなことを意味しそうでしょうか。",
          ],
        },
        intervention: {
          name: "認知の柔軟化と介入",
          short: "認知",
          focus: "ソクラテス式質問 · 別の視点",
          goal: "ソクラテス式の問いかけと別の視点を通して、自動思考を絶対的な事実ではなく仮説として検討する。",
          prompts: [
            "その考えが 100％ 正しいとしたら、それを支える根拠にはどんなものがありますか。逆に、少し違うかもしれないと思える材料はありますか。",
            "もし、信頼している友人が同じ状況で同じ考えを持っていたら、その方にどのような声をかけますか。",
          ],
        },
        homework: {
          name: "ホームワークとまとめ",
          short: "宿題",
          focus: "行動実験 · 持ち帰る気づき",
          goal: "無理なく試せる行動実験を一緒に具体化し、今日持ち帰る気づきと次回までの約束を確認する。",
          prompts: [
            "次回までに、ほんの少し試せそうな行動を一つ挙げるとしたら、どんなことでしょうか。いつ、どこで、どのくらいの時間なら無理なくできそうですか。",
            "今日の話し合いを通して、一番持ち帰りたい気づきは何でしょうか。それを一言で表すと、どうなりますか。",
          ],
        },
      },
    },
    historyLabel: "履歴",
    password: "パスワード",
    passwordAria: "アクセスパスワードを設定",
    privacyTitle: "個人情報の取り扱い：",
    privacyBody:
      "氏名・所属・住所・連絡先など、個人を特定できる情報は入力しないでください。テキストは設定されたモデルサービスにのみ送信され、履歴はこの端末のブラウザにのみ保存されます。音声認識はブラウザが提供する機能です（入力欄の説明をご覧ください）。",
    materialTitle: "匿名化した臨床素材",
    materialSubtitle:
      "項目ごとに入力するか、整っていない音声メモをそのまま貼り付け",
    fillExample: "例を入力",
    clear: "クリア",
    inputModeAria: "入力モード",
    guidedTab: "項目に沿って入力",
    freeTab: "自由入力 / 長文",
    speechStart: "音声入力",
    speechStop: "音声入力を停止",
    speechAppendTo: "認識結果は「{field}」に追加されます",
    speechListeningTo: "聞き取り中。結果は「{field}」に追加されます",
    speechInterim: "認識中：{text}",
    speechWaiting: "話し始めてください。少し止まると自動で聞き取りを続けます…",
    speechPrivacy:
      "音声認識はブラウザの機能です。音声がブラウザ提供元のサーバーに送られる場合があります。繊細な内容は手入力をおすすめします。",
    situationLabel: "きっかけの場面",
    situationHint: "いつ・どこで・誰が何を言った／したか",
    situationPlaceholder:
      "例：先週木曜の朝の部門会議で、報告の途中に上司が眉をひそめ、同僚がスマホを見始めた。",
    thoughtsLabel: "自動思考",
    thoughtsHint: "その瞬間、いちばん怖かった／確信した一言",
    thoughtsPlaceholder:
      "例：また失敗した／きっと仕事ができないと思われた／次はクビになるに違いない。",
    emotionsLabel: "感情と身体の反応",
    emotionsHint: "感情を選択 · 強さを調整 · 身体感覚を記入",
    emotionChipsAria: "今の感情タグを選択（複数可）",
    emotionChipsHint: "複数選択可",
    emotionOptions: {
      anxiety: "不安",
      wronged: "つらさ",
      anger: "怒り",
      helplessness: "無力感",
      shame: "恥",
    },
    intensityLabel: "感情の強さ",
    intensityHint: "0 = わずかな揺らぎ、100 = 耐えがたいほど強い",
    intensityValue: "{value} / 100",
    intensityLow: "0 わずか",
    intensityHigh: "100 非常に強い",
    intensityHighHint:
      "80 以上：AI はまず感情を落ち着かせ、その後で認知に取り組みます",
    bodyLabel: "身体の感覚",
    bodyHint: "身体のどこに反応が出ているか",
    bodyPlaceholder: "例：手汗、動悸、肩こり、胃の締めつけ、不眠。",
    behaviorsLabel: "行動反応（その時 / 後で）",
    behaviorsHint: "回避・迎合・怒り・確認の繰り返し？",
    behaviorsPlaceholder:
      "例：会議では報告を早々に切り上げた。会議後にチャットを何度も見返し、言葉を何度も確認した。反対意見を言えず相手に合わせた。家に帰って家族に怒鳴った。",
    pastContext: {
      toggle: "深層背景を追加（任意：過去の似た体験・幼少期の記憶）",
      label: "深層背景",
      added: "入力済み",
      hint: "この懐かしい感覚は、以前（または子どもの頃）のどんな出来事を思い出させますか。そのとき、身近な大切な人はあなたにどう接していましたか。",
      placeholder:
        "任意。例：小学生のとき、テストの点数が悪くて父に「お前は本当に役立たずだ」と皆の前で言われた……",
    },
    freeLabel: "自由入力",
    freePlaceholder:
      "整っていない会話ログや音声の文字起こしをそのまま貼り付けてください。例：えっと、どこから話せばいいか…先週の会議のときに……（モデルが雑音を除き、場面・自動思考・信念を整理します）",
    guidedHint:
      "4 つのステップに沿って入力してください（場面・思考・感情と身体・行動の 5 要素をカバー）。不明な項目は空欄で構いません（モデルが「要確認」と表示します）",
    freeHint:
      "整理は不要です。場面・実際の言葉・感情の強さ・身体感覚・行動を具体的に",
    analyze: "CBT の構造化分析を開始",
    analyzing: "認知概念化を生成しています…",
    disclaimer:
      "結果は大規模言語モデルによる生成物で、教育・スーパービジョンの補助を目的としています。臨床診断の代わりにはなりません。",
    fabTitle: "ダウンアロー / ソクラテス式深掘り",
    fabSubtitle: "自動思考をいつでも深掘り",
    fabAria: "ダウンアローとソクラテス式深掘りを開く",
    example: {
      situation:
        "先週木曜の朝の部門会議で、報告の途中に上司が眉をひそめ、同僚がスマホを見始めた。",
      thoughts:
        "また失敗した。きっと仕事ができないと思われた。次はクビになるに違いない。",
      bodyReactions: "手汗、動悸、肩こり、不眠が続く。",
      behaviors:
        "報告を早々に切り上げ、会議後にチャットを何度も見返し、グループでの発言を避け、週末は資料を繰り返し修正した。",
      pastContext:
        "小学生のとき、テストの点数が悪くて父に「お前は本当に役立たずだ」と皆の前で言われた。今回の報告前の感覚とよく似ている。",
      complaint: `クライエント：女性、29 歳、IT 企業のプロダクトマネージャー（匿名化済み）。この 3 か月、不眠と動悸が続き、会議での報告中に「言い間違えて能力の低さを見抜かれる」のではないかと心配している。
場面：先週木曜の部門会議で、報告の途中に上司が眉をひそめ、同僚がスマホを見始めた。
自動思考：「また失敗した」「きっと仕事ができないと思われた」「次はクビになるに違いない」。
感情：不安 85 点、恥 70 点。身体：手汗、動悸、肩こり。
行動：報告を早々に切り上げ、会議後にチャットを何度も見返し、グループでの発言を避け、週末は資料を繰り返し修正した。
深層背景：小学生のとき、テストの点数が悪くて父に「お前は本当に役立たずだ」と皆の前で言われた。今回の報告前の感覚とよく似ている。`,
    },
    complaintSections: {
      situation: "きっかけの場面（何が起きたか）",
      thoughts: "自動思考（頭に浮かんだ思い）",
      emotions: "感情と身体の反応",
      emotionTags: "感情タグ",
      intensity: "感情の強さ",
      body: "身体の感覚",
      behaviors: "行動反応（その時・後でどう対処したか）",
      pastContext: "深層背景（過去の似た体験・幼少期の記憶）",
    },
    errors: {
      minGuided:
        "{min} 文字以上入力してください。まず何が起きたかを書き、そのときの考え・感情・行動を添えてください。",
      minFree: "{min} 文字以上で、具体的な場面・考え・感情を入力してください。",
      tooLong:
        "内容が長すぎます（現在 {length} 文字）。{max} 文字以内に短縮してからお試しください。",
      analyzeFailed: "分析に失敗しました。しばらくしてからお試しください。",
      emptyResult:
        "モデルの返答が空でした。場面と思考をより詳しく書いてからお試しください。",
      network: "通信に失敗しました。ネットワーク接続を確認してからお試しください。",
      password: "パスワードが違います。もう一度入力してください。",
    },
    toast: {
      copied: "クリップボードにコピーしました",
      copiedAll: "ノート全体をコピーしました",
      nothing: "コピーできる内容がありません",
      copyFailed:
        "コピーに失敗しました。テキストを選択して手動でコピーしてください",
    },
    loading: {
      title: "認知概念化を生成しています…",
      hint: "通常 10〜30 秒かかります。ページを開いたままお待ちください",
    },
    empty: {
      title: "概念化の生成待ち",
      body: "ガイドに沿って 4 つの項目（きっかけ、自動思考、感情と身体の反応、行動反応）を入力するか、整っていない音声の文字起こしを貼り付け、「CBT の構造化分析を開始」を押してください。モデルが話し言葉のノイズを取り除き、以下を出力します。",
      sections: [
        "きっかけ",
        "自動思考",
        "認知の歪み",
        "中間信念",
        "核心信念",
        "治療戦略",
      ],
    },
    history: {
      title: "履歴",
      subtitle: "この端末のブラウザにのみ保存 · 最大 {limit} 件",
      backdropAria: "履歴を閉じる",
      closeAria: "閉じる",
      empty: "履歴はまだありません",
      emptyHint: "分析が完了すると、ここに自動で保存されます",
      view: "概念化を見る",
      deleteAria: "この履歴を削除",
      confirmClear: "すべて削除する",
      cancel: "キャンセル",
      clearAll: "履歴をすべて削除",
    },
    result: {
      kicker: "認知概念化",
      title: "構造化された認知概念化",
      generatedAt: "{time} に生成",
      copyAll: "すべてコピー",
      copied: "コピーしました",
      modelPath: "認知モデルの流れ",
      modelHint: "CBT モデル",
      behaviorCycle: "行動の悪循環",
      behaviorCycleHint: "短期的な緩和 → 長期的な維持",
      behaviorCycleEmpty:
        "明確な行動の悪循環はまだ見つかりません。その時・後で実際に取った行動を補足してください。",
      behaviorSuggestions: "行動変容の提案",
      behaviorSuggestionsBadge: "行動の連鎖に対応",
      trigger: "きっかけの出来事",
      triggerHint: "場面の手がかり",
      triggerEmpty:
        "明確なきっかけが見つかりませんでした。主訴に時間・場所・人物・具体的な出来事を補足してください。",
      thoughts: "自動思考",
      thoughtCount: "{count} 件",
      thoughtsEmpty: "自動思考は見つかりませんでした。",
      deepDive: "🎯 この思考を深掘り",
      distortions: "認知の歪み",
      distortionCount: "{count} 項目",
      distortionsEmpty: "典型的な認知の歪みは見つかりませんでした。",
      intermediate: "中間信念",
      intermediateHint: "ルール / 態度 / 仮定",
      intermediateEmpty: "中間信念は見つかりませんでした。",
      core: "核心信念",
      coreFocus: "注目ポイント",
      coreEmpty:
        "明確な核心信念はまだ見えていません。ダウンアロー法でさらに掘り下げられます。",
      coreHint:
        "核心信念は「私は……」「人は……」「世界は……」といった絶対的な言い方で現れ、長期介入の中心になります。",
      historicalLink: "歴史のつながり（幼少期の記憶）",
      historicalLinkHint: "過去の傷が今どう重なるか",
      strategies: "次のステップガイド",
      strategiesBadge: "介入の提案",
      goal: "目標：{goal}",
      questions: "質問例",
      copyQuestionToast: "この質問をコピーしました",
      copyQuestionAria: "この質問をコピー",
      strategiesEmpty:
        "次のステップガイドが生成されませんでした。感情・行動・信念の情報を補足してからお試しください。",
      footnote:
        "以上は記述に基づく仮説的な概念化です。面接でクライエントと一緒に検証・修正してください。",
    },
    socratic: {
      title: "ダウンアロー · ソクラテス式深掘り",
      subtitle: "独立したワークスペース · メインの分析結果は変わりません",
      closeAria: "深掘りワークスペースを閉じる",
      close: "閉じる",
      stepLabel: "Step 01 · 考えを特定",
      thoughtTitle: "具体的な自動思考を一つ入力",
      standalone: "単独でも使えます",
      thoughtLabel: "自動思考（NAT）",
      thoughtPlaceholder:
        "例：今回の報告は失敗した。上司はきっと私の能力を疑っている。",
      thoughtHint: "一人称の言葉のまま、具体的なほど下へ掘り下げやすくなります",
      contextLabel: "背景の場面（任意）",
      contextPlaceholder:
        "例：会議で上司が眉をひそめ、同僚がスマホを見ていた。その後もずっと動悸がする。",
      contextHint: "空欄でも大丈夫です。この考えだけをもとに仮説的に推論します",
      submit: "ダウンアロー＋ソクラテス式で深掘りする",
      submitting: "階層ごとに深掘りしています…",
      privacy:
        "この自動思考と背景だけをモデルサービスに送信します。独立した推論で、メインの結果は変更しません。",
      inputChanged:
        "入力が変更されました。下の結果は前回の送信内容のままです。上のボタンをもう一度押すと新しい結果を生成できます。",
      introTitle: "一つの考えから、4 層へ",
      introBody:
        "表層の自動思考から中間ルール、核心信念へと順に問いを重ね、そのまま使えるソクラテス式の問いを 5 組用意します。",
      introCard1Label: "01 · ダウンアロー",
      introCard1Text: "自動思考 → 表層の心配 → 中間ルール → 核心信念",
      introCard2Label: "02 · ソクラテス式",
      introCard2Text: "各組に問いかけの言葉と、認知がゆるむきっかけを添えます",
      introCard3Label: "03 · バランス思考",
      introCard3Text: "無理に前向きにならない、しなやかな代替思考を一つ",
      introCard4Label: "04 · コーピング",
      introCard4Text: "認知と行動の両面から、具体的な対処を 2〜3 個",
      dimensions: [
        "根拠を探す",
        "別の説明",
        "破局化を防ぐ",
        "ダブルスタンダード法",
        "有用性の検討",
      ],
      loadingTitle: "ダウンアローをたどっています…",
      loadingHint:
        "まず中間ルールを探し、核心信念に近づきます。通常 15〜30 秒",
      resultKicker: "深掘り結果",
      resultTitle: "深掘り結果",
      resultBackground: "背景：{context}",
      resultGeneratedAt: "{time} に生成",
      read: "🔊 読み上げ",
      stopRead: "読み上げを停止",
      copy: "記録をコピー",
      copied: "コピーしました",
      copyToast: "今回の深掘り記録をコピーしました",
      timelineTitle: "ダウンアローのタイムライン",
      timelineBadge: "↓ 問いを重ねる",
      coreLayer: "最深部の核心層",
      followUp: "↓ さらに問いかける：{question}",
      questionsTitle: "ソクラテス式の問いと想定される反応",
      questionCount: "{count} 組",
      expectedFeedback: "認知のゆるみ / 理性的な視点",
      questionsEmpty:
        "今回はソクラテス式の問いが生成されませんでした。背景の場面を少し足してからお試しください。",
      balancedTitle: "バランスの取れた代替思考",
      balancedBadge: "この一言を持ち帰る",
      balancedEmpty:
        "今回は代替思考が生成されませんでした。より具体的な自動思考に変えてお試しください。",
      copingTitle: "おすすめの対処法",
      copingBadge: "認知 + 行動",
      copingEmpty:
        "今回は具体的な対処法が生成されませんでした。背景の場面を少し足してからお試しください。",
      footnote:
        "この結果は AI による生成物で、教育・スーパービジョンの補助にすぎません。ダウンアローの連鎖と核心信念は検証待ちの仮説であり、面接でクライエントと一緒に修正する必要があります。",
      fallbackLayer: "表層の自動思考",
      errors: {
        minThought: "具体的な自動思考を {min} 文字以上入力してください。",
        thoughtTooLong: "自動思考が長すぎます。{max} 文字以内に短縮してください。",
        contextTooLong: "背景の場面が長すぎます。{max} 文字以内に短縮してください。",
        failed: "深掘りに失敗しました。しばらくしてからお試しください。",
        emptyResult:
          "深掘り結果が空でした。より具体的な自動思考に変えてお試しください。",
        network: "通信に失敗しました。ネットワーク接続を確認してからお試しください。",
        password: "パスワードが違います。もう一度入力してください。",
      },
    },
  },
  reparenting: {
    init: "あなたのために小さな灯りをともしています…",
    title: "ほっと雑談",
    newChat: "新しい会話を始める",
    newChatShort: "新しい会話",
    password: "パスワード",
    passwordAria: "アクセスパスワードを設定",
    welcome:
      "来てくださったんですね。今日何があったとしても、ゆっくり話してください。",
    starters: [
      "今日は本当に疲れた。",
      "上司に言われて、胸が苦しい。",
      "自分がどうしてしまったのかわからない。",
    ],
    inputLabel: "話したいことを入力",
    placeholder: "一言で大丈夫、聞いています…",
    sendAria: "送信",
    typing: "返信を書いています",
    userAvatar: "私",
    retry: "もう一度",
    errors: {
      tooLong: "一度に {max} 文字以内で大丈夫です。ゆっくりでいいですよ。",
      failed: "うまく受け止められませんでした。もう一度試してみてください。",
      emptyReply: "今回は返信が届きませんでした。もう一度送ってみてください。",
      network: "通信が少し不安定なようです。もう一度試してみてください。",
      emptyHistory: "もう一言だけ、聞いています。",
      password: "パスワードが違います。もう一度入力してください。",
      confirmNewChat:
        "新しい会話を始めると、今の会話はこの端末から消去されます。始めますか？",
    },
  },
  speechRecognition: {
    notAllowed:
      "マイクの使用が許可されていません。ブラウザのサイト設定でマイクを許可してからお試しください。",
    serviceNotAllowed:
      "音声認識サービスの利用が許可されていません。OS やブラウザの権限を確認するか、Chrome / Edge / Safari をお使いください。",
    audioCapture:
      "利用できるマイクが見つかりません。接続を確認してからお試しください。",
    network: "音声認識にはネットワーク接続が必要です。接続を確認してください。",
    languageNotSupported:
      "このブラウザは選択した言語の音声認識に対応していません。文字入力に切り替えてください。",
    fallback:
      "音声認識でエラーが起きました。しばらくしてから、または文字入力でお試しください。",
    unsupported:
      "このブラウザは音声入力に対応していません。Chrome・Edge・Safari（HTTPS または localhost）をおすすめします。文字入力もご利用いただけます。",
    stopped:
      "音声認識が止まりました。「音声入力」をもう一度押して続けてください。",
    startFailed:
      "音声入力を開始できませんでした。マイクの権限を確認してからお試しください。",
  },
  speechSynthesis: {
    unsupported:
      "このブラウザは読み上げに対応していません。Chrome・Edge・Safari をおすすめします。文字で読むこともできます。",
    empty: "読み上げる内容がありません。",
    interrupted: "読み上げが中断されました。もう一度ボタンを押してください。",
    startFailed:
      "読み上げを開始できませんでした。ブラウザの設定を確認してからお試しください。",
  },
};

const en: Dictionary = {
  meta: {
    title: "CBT Cognitive Conceptualization Assistant",
    description:
      "A CBT cognitive conceptualization assistant for therapists and supervisors, with CBT Analysis and Warm Chat modes.",
    reparentingTitle: "Warm Chat",
    reparentingDescription:
      "Warm Chat: meet yourself with the unconditional acceptance of an ideal parent, settle the emotion first, then gently explore automatic thoughts and core beliefs through Socratic questions.",
  },
  nav: {
    aria: "Switch mode",
    brand: "Inner Workspace",
    cbt: "CBT Analysis",
    reparenting: "Warm Chat",
    dataLocal: "Stored on this device only",
    languageAria: "Change interface language",
    languageMenu: "Select language",
  },
  password: {
    title: "Enter access password",
    description:
      "The password prevents others from using your quota if the link is shared. It is stored only in this browser.",
    label: "Access password",
    placeholder: "Enter the password from your administrator",
    show: "Show password",
    hide: "Hide password",
    submit: "Open the tool",
    cancel: "Cancel",
    footnote:
      "This tool supports psychological education and supervision only; it does not replace professional diagnosis or treatment.",
  },
  cbt: {
    init: "Preparing your workspace…",
    title: "CBT Cognitive Conceptualization Assistant",
    subtitle:
      "Supervisor lens · Structured conceptualization · Data stays on this device",
    sessionFlow: {
      title: "CBT Session Flow",
      aria: "CBT full-session flow guide",
      stagesAria: "The five stages of a CBT session",
      stageLabel: "Stage",
      close: "Close stage tips",
      objective: "Core goal for this stage",
      scripts: "Opening / transition phrases you can use",
      copy: "Copy this phrase",
      copied: "Copied",
      copyFailed: "Copy failed",
      stages: {
        checkIn: {
          name: "Rapport & assessment",
          short: "Rapport",
          focus: "Emotion check-in · Safety first",
          goal: "Build safety and check in on the client's emotion so they feel understood and ready to go deeper.",
          prompts: [
            "Thank you for coming in today. If you rated how you feel right now from 0 to 100, what would you say?",
            "Before we begin, how can we work together today so you feel safer and more comfortable?",
          ],
        },
        agenda: {
          name: "Agenda setting",
          short: "Agenda",
          focus: "Today's most important concern",
          goal: "Focus on the one concern the client most wants to address today and agree on what would make the session worthwhile.",
          prompts: [
            "We have limited time today. If you could focus on just one specific concern, which one matters most?",
            "What would make today's conversation feel worthwhile by the end?",
          ],
        },
        formulation: {
          name: "Conceptualization & deepening",
          short: "Concept",
          focus: "Situation · Thought · Emotion · Behavior · Core belief",
          goal: "Link the situation, thoughts, emotions, body reactions, and behavior, then form a hypothesis about the underlying core belief.",
          prompts: [
            "What was the first thought that went through your mind? If you can, use the exact words from that moment.",
            "If that thought were true, what would it say about you or about how the world works?",
          ],
        },
        intervention: {
          name: "Cognitive flexibility & intervention",
          short: "Reframe",
          focus: "Socratic questions · Alternative perspectives",
          goal: "Use Socratic questions and alternative perspectives to examine the automatic thought as a hypothesis, not a fact.",
          prompts: [
            "If that thought were 100% true, what evidence supports it? Is there anything that suggests it might not be fully true?",
            "If a trusted friend had the same thought in this situation, what would you say to them?",
          ],
        },
        homework: {
          name: "Homework & wrap-up",
          short: "Wrap-up",
          focus: "Behavioral experiment · Takeaway",
          goal: "Co-design a feasible behavioral experiment and confirm the takeaway and next steps.",
          prompts: [
            "Before our next session, is there one small action you could try? When, where, and for how long?",
            "What is the one takeaway you most want to carry with you? If you had to say it in one sentence, what would it be?",
          ],
        },
      },
    },
    historyLabel: "History",
    password: "Password",
    passwordAria: "Set access password",
    privacyTitle: "Privacy reminder:",
    privacyBody:
      "Please remove names, employers, addresses, contact details, and any other identifying information. Text is sent only to the model service you configured, and history stays in this browser. Speech recognition is provided by your browser; see the note in the input area.",
    materialTitle: "De-identified clinical material",
    materialSubtitle: "Fill in the guided fields, or paste a messy transcript",
    fillExample: "Use example",
    clear: "Clear",
    inputModeAria: "Input mode",
    guidedTab: "Guided",
    freeTab: "Free text / Long notes",
    speechStart: "Voice input",
    speechStop: "Stop voice input",
    speechAppendTo: "Transcript will be appended to “{field}”",
    speechListeningTo: "Listening — transcript goes to “{field}”",
    speechInterim: "Recognizing: {text}",
    speechWaiting: "Start speaking. It keeps listening after a short pause…",
    speechPrivacy:
      "Speech recognition is provided by your browser; audio may be sent to the browser vendor's servers. Type sensitive content manually.",
    situationLabel: "Triggering situation",
    situationHint: "Time, place, who said or did what",
    situationPlaceholder:
      "e.g. At last Thursday's team meeting, halfway through my report the manager frowned and a colleague started scrolling on their phone.",
    thoughtsLabel: "Automatic thoughts",
    thoughtsHint: "The thought you feared or believed most in that moment",
    thoughtsPlaceholder:
      "e.g. I messed up again / They must think I'm incompetent / I'll be let go next time.",
    emotionsLabel: "Emotions and body reactions",
    emotionsHint: "Pick emotions · set intensity · note body sensations",
    emotionChipsAria: "Select current emotion tags; multiple allowed",
    emotionChipsHint: "Select all that apply",
    emotionOptions: {
      anxiety: "Anxiety",
      wronged: "Wronged",
      anger: "Anger",
      helplessness: "Helplessness",
      shame: "Shame",
    },
    intensityLabel: "Emotion intensity",
    intensityHint: "0 = a mild flutter, 100 = unbearable",
    intensityValue: "{value} / 100",
    intensityLow: "0 Mild",
    intensityHigh: "100 Intense",
    intensityHighHint: "80 or above: AI soothes first, then works cognitively",
    bodyLabel: "Body sensations",
    bodyHint: "Where the body reacts",
    bodyPlaceholder:
      "e.g. sweaty palms, racing heart, tight shoulders and neck, tight stomach, insomnia.",
    behaviorsLabel: "Behavioral response (then / afterwards)",
    behaviorsHint: "Avoiding, pleasing, lashing out, or repeatedly checking?",
    behaviorsPlaceholder:
      "e.g. Ended the report abruptly; reread the chat history and rechecked wording repeatedly; avoided disagreeing and tried to please others; lashed out at family at home.",
    pastContext: {
      toggle: "Add Deeper Context (Optional: Past Memories)",
      label: "Deeper context",
      added: "Added",
      hint: "What earlier experience (or childhood memory) does this familiar feeling remind you of? How did the important people around you treat you then?",
      placeholder:
        "Optional. e.g. In primary school I did poorly on a test and my father said in front of everyone, “You're useless.”…",
    },
    freeLabel: "Free narration",
    freePlaceholder:
      "Paste a messy conversation log or speech transcript as-is; no need to tidy it. For example: Hmm, I don't know where to start… last week in the meeting… (the model will strip the noise first, then extract the situation, automatic thoughts, and beliefs)",
    guidedHint:
      "Fill in the four steps covering the five factors (situation, thoughts, emotions and body, behavior); leave unknowns blank and the model will mark them as “to be clarified”",
    freeHint:
      "No need to organize: be specific about the situation, exact words, intensity, body sensations, and behavior",
    analyze: "Start CBT analysis",
    analyzing: "Generating cognitive conceptualization…",
    disclaimer:
      "Generated by a large language model for education and supervision only; not a substitute for clinical diagnosis.",
    fabTitle: "Downward Arrow / Socratic deep dive",
    fabSubtitle: "Deep-dive any automatic thought",
    fabAria: "Open the downward arrow and Socratic deep-dive workbench",
    example: {
      situation:
        "At last Thursday's team meeting, halfway through my report the manager frowned and a colleague started scrolling on their phone.",
      thoughts:
        "I messed up again; they must think I'm incompetent; I'll definitely be let go next time.",
      bodyReactions:
        "Sweaty palms, racing heart, tight shoulders and neck, several sleepless nights.",
      behaviors:
        "Ended the report abruptly, reread the chat history repeatedly, avoided speaking in the group chat, and kept revising the slides over the weekend.",
      pastContext:
        "In primary school I did poorly on a test and my father said in front of everyone, “You're useless.” It feels very similar to how I feel before this report.",
      complaint: `Client, female, 29, product manager at an internet company (de-identified). For the past three months she has had recurring insomnia and palpitations, fearing that she will "say the wrong thing and reveal her incompetence" while presenting at meetings.
Situation: At last Thursday's team meeting, halfway through her report the manager frowned and a colleague started scrolling on their phone.
Automatic thoughts: "I messed up again", "They must think I'm incompetent", "I'll definitely be let go next time".
Emotions: Anxiety 85, shame 70. Body: sweaty palms, racing heart, tight shoulders and neck.
Behavior: Ended the report abruptly, reread the chat history repeatedly afterwards, avoided speaking in the group chat, and kept revising the slides over the weekend.
Deeper context: In primary school I did poorly on a test and my father said in front of everyone, “You're useless.” It feels very similar to how I feel before this report.`,
    },
    complaintSections: {
      situation: "Triggering situation (what happened)",
      thoughts: "Automatic thoughts (what flashed through the mind)",
      emotions: "Emotions and body reactions",
      emotionTags: "Emotion tags",
      intensity: "Emotion intensity",
      body: "Body sensations",
      behaviors: "Behavioral response (how it was handled then or afterwards)",
      pastContext: "Deeper context (past similar experiences / childhood imprints)",
    },
    errors: {
      minGuided:
        "Please write at least {min} characters: first what happened, then the thoughts, emotions, and behavioral response at that moment.",
      minFree:
        "Please enter at least {min} characters describing the situation, thoughts, and feelings.",
      tooLong:
        "Content is too long ({length} characters). Please shorten it to {max} characters and try again.",
      analyzeFailed: "Analysis failed. Please try again later.",
      emptyResult:
        "The model returned an empty result. Add more detail about the situation and thoughts, then try again.",
      network: "Network request failed. Check your connection and try again.",
      password: "Incorrect password. Please try again.",
    },
    toast: {
      copied: "Copied to clipboard",
      copiedAll: "Copied the full note",
      nothing: "Nothing to copy yet",
      copyFailed: "Copy failed. Please select the text and copy manually.",
    },
    loading: {
      title: "Building the cognitive conceptualization…",
      hint: "Usually takes 10–30 seconds; please keep this page open",
    },
    empty: {
      title: "Waiting for a conceptualization",
      body: "Fill in the four guided modules (triggering situation, automatic thoughts, emotions and body reactions, behavioral response), or paste a messy transcript, then tap “Start CBT analysis”. The model will clean up spoken-language noise first and then produce the sections below.",
      sections: [
        "Triggering event",
        "Automatic thoughts",
        "Cognitive distortions",
        "Intermediate beliefs",
        "Core beliefs",
        "Treatment strategies",
      ],
    },
    history: {
      title: "History",
      subtitle: "Stored only in this browser · up to {limit} entries",
      backdropAria: "Close history",
      closeAria: "Close",
      empty: "No history yet",
      emptyHint: "Each completed analysis is saved here automatically",
      view: "View conceptualization",
      deleteAria: "Delete this entry",
      confirmClear: "Clear everything",
      cancel: "Cancel",
      clearAll: "Clear all history",
    },
    result: {
      kicker: "Cognitive Conceptualization",
      title: "Structured cognitive conceptualization",
      generatedAt: "Generated {time}",
      copyAll: "Copy all",
      copied: "Copied",
      modelPath: "Cognitive model pathway",
      modelHint: "CBT model",
      behaviorCycle: "Behavioral vicious cycle",
      behaviorCycleHint: "Short-term relief → long-term maintenance",
      behaviorCycleEmpty:
        "No clear behavioral vicious cycle was identified. Add what the client actually did at the time or afterwards.",
      behaviorSuggestions: "Behavior change suggestions",
      behaviorSuggestionsBadge: "Matched to the cycle",
      trigger: "Triggering event",
      triggerHint: "Situational cues",
      triggerEmpty:
        "No clear triggering event was found. Add the time, place, people, and specific event to the intake text.",
      thoughts: "Automatic thoughts",
      thoughtCount: "{count}",
      thoughtsEmpty: "No automatic thoughts were found.",
      deepDive: "🎯 Deep-dive this thought",
      distortions: "Cognitive distortions",
      distortionCount: "{count}",
      distortionsEmpty: "No typical cognitive distortions were found.",
      intermediate: "Intermediate beliefs",
      intermediateHint: "Rules / attitudes / assumptions",
      intermediateEmpty: "No intermediate beliefs were found.",
      core: "Core beliefs",
      coreFocus: "Key focus",
      coreEmpty:
        "No clear core belief has formed yet. You can keep exploring with the downward arrow technique.",
      coreHint:
        "Core beliefs often appear as absolute statements such as “I am…”, “Others are…”, “The world is…”, and are a central target of longer-term work.",
      historicalLink: "Historical link (childhood imprints)",
      historicalLinkHint: "How an old wound echoes now",
      strategies: "Next-step guide",
      strategiesBadge: "Intervention ideas",
      goal: "Goal: {goal}",
      questions: "Example questions",
      copyQuestionToast: "Question copied",
      copyQuestionAria: "Copy this question",
      strategiesEmpty:
        "No next-step guidance was generated. Add information about emotions, behavior, and beliefs, then try again.",
      footnote:
        "This is a hypothetical conceptualization based on the description. Validate and revise it together with the client in session.",
    },
    socratic: {
      title: "Downward Arrow · Socratic Deep Dive",
      subtitle: "Standalone workbench · does not overwrite the main analysis",
      closeAria: "Close the deep-dive workbench",
      close: "Close",
      stepLabel: "Step 01 · Pin the thought",
      thoughtTitle: "Enter one specific automatic thought",
      standalone: "Works standalone",
      thoughtLabel: "Automatic thought (NAT)",
      thoughtPlaceholder:
        "e.g. I blew this presentation; my manager must think I'm incompetent.",
      thoughtHint:
        "Keep the first-person wording; the more specific, the easier to go deeper",
      contextLabel: "Context (optional)",
      contextPlaceholder:
        "e.g. During the meeting my manager frowned and a colleague was on their phone; I felt panicky afterwards.",
      contextHint:
        "Optional — the model will reason hypothetically from this thought alone",
      submit: "Start downward arrow + Socratic deep dive",
      submitting: "Digging layer by layer…",
      privacy:
        "Only this thought and context are sent to the model service; the main results stay untouched.",
      inputChanged:
        "Input changed. The result below still reflects the previous submission; press the button above again to generate a new result.",
      introTitle: "One thought, four layers deeper",
      introBody:
        "The workbench moves from the surface automatic thought through intermediate rules to core beliefs, then prepares five Socratic questions you can say out loud.",
      introCard1Label: "01 · DOWNWARD ARROW",
      introCard1Text:
        "Automatic thought → surface worry → intermediate rule → core belief",
      introCard2Label: "02 · SOCRATIC",
      introCard2Text:
        "Each round pairs a question with the loosening it may create",
      introCard3Label: "03 · BALANCED THOUGHT",
      introCard3Text:
        "One balanced alternative thought, without forced optimism",
      introCard4Label: "04 · COPING",
      introCard4Text:
        "2–3 concrete cognitive and behavioral coping steps",
      dimensions: [
        "Looking for evidence",
        "Alternative explanations",
        "Decatastrophizing",
        "Double-standard technique",
        "Usefulness check",
      ],
      loadingTitle: "Following the downward arrow…",
      loadingHint:
        "First the intermediate rule, then closer to the core belief; usually 15–30 seconds",
      resultKicker: "Deep dive result",
      resultTitle: "Deep-dive result",
      resultBackground: "Context: {context}",
      resultGeneratedAt: "Generated {time}",
      read: "🔊 Read aloud",
      stopRead: "Stop reading",
      copy: "Copy record",
      copied: "Copied",
      copyToast: "Deep-dive record copied",
      timelineTitle: "Downward arrow timeline",
      timelineBadge: "↓ layer by layer",
      coreLayer: "Deepest core layer",
      followUp: "↓ Follow-up question: {question}",
      questionsTitle: "Socratic questions and expected responses",
      questionCount: "{count} rounds",
      expectedFeedback: "Cognitive loosening / balanced view",
      questionsEmpty:
        "No Socratic questions were generated this time. Add a little context and try again.",
      balancedTitle: "Balanced alternative thought",
      balancedBadge: "Take this with you",
      balancedEmpty:
        "No balanced alternative thought was generated. Try a more specific automatic thought.",
      copingTitle: "Recommended coping steps",
      copingBadge: "Cognitive + behavioral",
      copingEmpty:
        "No concrete coping steps were generated. Add a little context and try again.",
      footnote:
        "This result is AI-generated and supports education and supervision only. The downward-arrow chain and core beliefs are hypotheses to be validated and revised with the client in session.",
      fallbackLayer: "Surface automatic thought",
      errors: {
        minThought:
          "Please enter at least {min} characters of a specific automatic thought.",
        thoughtTooLong:
          "The automatic thought is too long. Shorten it to {max} characters.",
        contextTooLong:
          "The context is too long. Shorten it to {max} characters.",
        failed: "Deep dive failed. Please try again later.",
        emptyResult:
          "The model returned an empty deep-dive result. Try a more specific automatic thought.",
        network: "Network request failed. Check your connection and try again.",
        password: "Incorrect password. Please try again.",
      },
    },
  },
  reparenting: {
    init: "Lighting a small lamp for you…",
    title: "Warm Chat",
    newChat: "Start a new chat",
    newChatShort: "New chat",
    password: "Password",
    passwordAria: "Set access password",
    welcome:
      "You're here. Whatever happened today, you can tell me slowly.",
    starters: [
      "I'm really exhausted today.",
      "My manager said something and my chest feels tight.",
      "I don't know what's wrong with me.",
    ],
    inputLabel: "Type what you want to say",
    placeholder: "One sentence is enough — I'm listening…",
    sendAria: "Send",
    typing: "Replying",
    userAvatar: "Me",
    retry: "Try again",
    errors: {
      tooLong: "Let's keep it under {max} characters at a time. Take your time.",
      failed: "I couldn't catch that just now. Could you try again?",
      emptyReply: "No reply came through this time. Try sending it again?",
      network: "The connection seems a little unsteady. Try again?",
      emptyHistory: "Say one more thing — I'm listening.",
      password: "Incorrect password. Please try again.",
      confirmNewChat:
        "Starting a new chat will clear this conversation from your device. Start over?",
    },
  },
  speechRecognition: {
    notAllowed:
      "Microphone permission was denied. Allow the microphone in your browser's site settings and try again.",
    serviceNotAllowed:
      "The browser does not allow the speech recognition service. Check system or browser permissions, or use Chrome / Edge / Safari.",
    audioCapture:
      "No available microphone was detected. Check the device connection and try again.",
    network:
      "Speech recognition needs a network connection. Check your connection and try again.",
    languageNotSupported:
      "This browser does not support speech recognition for the selected language. Please type instead.",
    fallback:
      "Speech recognition ran into an error. Try again later or type instead.",
    unsupported:
      "This browser does not support voice input. Use Chrome, Edge, or Safari (HTTPS or localhost), or simply type.",
    stopped:
      "Speech recognition stopped. Tap “Voice input” again to continue.",
    startFailed:
      "Could not start voice input. Check microphone permission and try again.",
  },
  speechSynthesis: {
    unsupported:
      "This browser does not support read-aloud. Use Chrome, Edge, or Safari, or read the text directly.",
    empty: "There is nothing to read aloud yet.",
    interrupted: "Read-aloud was interrupted. Press the button again.",
    startFailed:
      "Could not start read-aloud. Check your browser settings and try again.",
  },
};

export type Dictionary = typeof zh;

export const DICTIONARIES: Record<"zh" | "ja" | "en", Dictionary> = {
  zh,
  ja,
  en,
};









