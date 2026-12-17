/**
 * 中英文界面文案。
 *
 * - 所有界面文字都走 t(key, params)；切换语言时凡是调用过 t() 的 computed / 模板都会自动重算。
 * - 默认中文（与旧版本行为一致）；语言选择由 store 持久化到 localStorage。
 * - 选手姓名、备注、自定义特征属于用户数据，不翻译；预设特征按中文原文存储，显示时再翻译。
 */
import { ref } from 'vue'
import type { EndType, FormatPreset, MatchConfig, MatchEnd, Mode } from './types'
import { changeEndsRuleOf, tbRuleOf, tbTargetOf, ZH_CALL_LABELS, type CallLabels } from './engine'

export type Lang = 'zh' | 'en'

const zh = {
  // 通用
  'common.player': '选手',
  'common.sep': ' ｜ ',
  'common.cancel': '取消',
  'common.done': '完成',
  'common.on': '开',
  'common.off': '关',

  'app.title': '网球裁判记分',

  // 底部导航
  'nav.scoring': '记分',
  'nav.stats': '统计',
  'nav.history': '历史',
  'nav.more': '更多',

  'mode.singles': '单打',
  'mode.doubles': '双打',

  // 队伍 / 选手
  'team.side': '{team} 方',
  'team.team': '{team} 队',
  'team.teamPlayer': '{team}队 {n}',
  'team.teamPlayerShort': '{team}队{n}',

  // 赛制
  'format.sets': '{bestOf} 盘 {setsToWin} 胜',
  'format.ad': '占先制',
  'format.noAd': '无占先',
  'format.setsLabel': '盘制',
  'format.set1': '1 盘决胜',
  'format.set2': '3 盘 2 胜',
  'format.set3': '5 盘 3 胜',
  'format.gamesLabel': '每盘局数',
  'format.gamesLabelTb': '每盘局数（{n}-{n} 时进入抢七）',
  'format.first3': '先胜 3 局',
  'format.first4': '先胜 4 局',
  'format.first6': '先胜 6 局',
  'format.adLabel': '占先规则',
  'format.adLong': '占先制（AD）',
  'format.noAdShort': '无占先',
  'format.noAdLong': '无占先（平分决胜一分）',
  'format.finalLabel': '决胜盘格式',
  'format.finalOnly': '（本场唯一一盘）',
  'format.tb5Short': '抢五',
  'format.tb7Short': '抢七',
  'format.tb5': '抢五',
  'format.tb': '抢七',
  'format.tb7': '抢七',
  'format.superTb': '超级抢十',
  'format.superTb10': '超级抢十',
  'format.long': '长盘',
  'format.long2': '长盘（净胜 2 局）',
  'format.tbRuleLabel': '抢分制决胜规则',
  'format.tbSetsLabel': '比赛形态',
  'format.tbSetsOff': '常规盘',
  'format.tbSetsOn': '整盘抢局',
  'format.tbSetsHint': '每盘开局直接进入抢局，不先打常规局；局数选项不适用',
  'format.tbTargetLabel': '抢局目标分',
  'format.tb11': '抢十一',
  'format.tbTargetN': '抢{n}',
  'format.custom': '自定义',
  'format.tbSetChangeEndsLabel': '盘间换边',
  'setup.moreRules': '更多规则',
  'setup.moreRulesHint': '抢分制决胜规则、换边规则与纯净模式',
  'setup.presetsTitle': '预设赛制',
  'setup.presetsShow': '管理预设赛制',
  'setup.saveCurrentAsPreset': '把当前赛制存为预设',
  'format.tbWinBy2': '净胜 2 分',
  'format.tbNoAd': '1 分决胜（平分一分定胜负）',
  'format.tbNoAdShort': '抢局1分决胜',
  'format.tbFirstToShort': '1 分决胜',
  'format.finalShort': '决胜盘：{fmt}',
  'format.changeEndsLabel': '换边规则',
  'format.ceStandard': '标准规则',
  'format.cePerSet': '每盘换边',
  'format.ceTbOnly': '仅抢局内换',
  'format.ceNever': '不换边',
  'format.ceHintStandard': '每盘奇数局结束后换边；抢局中每 6 分换一次；盘间按总局数奇偶决定',
  'format.ceHintPerSet': '只在每盘结束后换边，盘内与抢局中不换（校园赛、俱乐部活动常用）',
  'format.ceHintTbOnly': '只在抢局中每 6 分换一次边，局末与盘间不换（抢十快速赛常用）',
  'format.ceHintNever': '整场不换边，固定场地打到比赛结束（内部赛、快闪赛常用）',
  'format.firstServer': '先发球方',
  'format.firstServerTeamA': 'A 队先发球员',
  'format.firstServerTeamB': 'B 队先发球员',
  'format.apply': '应用赛制',
  'format.configTitle': '赛制与发球（开赛后可改）',
  'format.configHint':
    '修改后会按新赛制重放已有比分（发球方、局数、盘数重新计算）。已有分数时，原比赛会先自动存入存档；如果按新赛制比赛已经分出胜负，多余的分数会被丢弃。单打 / 双打不能在这里改。',
  'format.updated': '赛制已更新',
  'format.updateFailed': '赛制更新失败',
  'format.archived': '原比赛已自动存档',
  'format.dropped': '按新赛制比赛提前结束，丢弃了最后 {n} 分',

  // 结束方式（完整名称 / 标记按钮上的短名称）
  'end.unknown': '未标记',
  'end.ace': 'ACE',
  'end.double_fault': '双误',
  'end.serve_winner': '发球直得',
  'end.winner': '制胜分',
  'end.unforced_error': '对方非受迫失误',
  'end.forced_error': '对方受迫失误',
  'chip.unknown': '未标记',
  'chip.ace': 'ACE',
  'chip.double_fault': '双误',
  'chip.serve_winner': '发球直得',
  'chip.winner': '制胜分',
  'chip.unforced_error': '对手非受迫',
  'chip.forced_error': '对手受迫',
  'chip.clear': '清除标记',

  'reason.retired': '退赛',
  'reason.default': '弃权',

  // 调色板
  'color.red': '红',
  'color.blue': '蓝',
  'color.green': '绿',
  'color.amber': '橙',
  'color.purple': '紫',
  'color.teal': '青',
  'color.pink': '粉',
  'color.gray': '灰',

  // 语音播报
  'speech.matchOver': '比赛结束，{name}获胜',
  'speech.game': '局结束，{name}，局分{a}比{b}',
  'speech.set': '盘结束，{name}，{a}比{b}，盘分{sa}比{sb}',
  'speech.tb': '{name}拿下抢局，局分{a}比{b}',

  // 记分页
  'scoring.clockTitle': '比赛用时（暂停时间不计入）',
  'scoring.pause': '暂停计时',
  'scoring.resume': '继续计时',
  'scoring.undo': '撤销一分',
  'scoring.undoEnd': '撤销结束',
  'scoring.colSets': '盘',
  'scoring.colGames': '局',
  'scoring.colPoints': '分',
  'scoring.serving': '发球',
  'scoring.deuceCourt': '平分区',
  'scoring.adCourt': '占先区',
  'scoring.left': '左区',
  'scoring.right': '右区',
  'scoring.sideNote': '（{side}）',
  'scoring.pointBtn': '{name} 得分',
  'scoring.subQuick': '点击后可补细分标记',
  'scoring.subDetailed': '点击后选择该分细节',
  'scoring.tagLast': '标记上一分',
  'scoring.tagTarget': '第 {seq} 分 · {name} 得分 · 当前：{endType}',
  'scoring.firstServeFault': '一发失误',
  'scoring.firstServeIn': '一发进球',
  'scoring.lets': '擦网×{n}',
  'scoring.tagEmpty': '暂无得分记录，先点上方大按钮记分',
  'scoring.chipsHint': '得分方式（以得分方视角标记这一分如何结束）',
  'scoring.letPlus': '擦网 +1',
  'scoring.letMinus': '擦网 -1',
  'scoring.chipsHint2': '发球事件同样记录到上一分：可再次点击取消，擦网可 -1 或清零',
  'scoring.thisGame': '本局',
  'scoring.noRecord': '暂无记录',
  'scoring.wonShort': '得分',
  'scoring.miniFirstServe': '一发成功率',
  'scoring.miniAceDf': 'ACE / 双误',
  'scoring.miniWinErr': '制胜 / 失误',

  // 提示条
  'alert.matchOver': '比赛结束 · {name} 获胜',
  'alert.matchOverHow': '（{reason}{note}）',
  'scoring.overViewStats': '查看统计',
  'scoring.overNewMatch': '开始新比赛',
  'scoring.pausedHint': '比赛已暂停，点「继续计时」恢复',
  'scoring.resumeShort': '继续计时',
  'alert.note': '：{note}',
  'alert.changeEnds': '请换边（场地图站位已交换）',
  'alert.changeEndsTb': '（抢七每 6 分换边）',
  'alert.changeEndsTbN': '（抢{target}每 6 分换边）',
  'alert.matchPoint': '赛点 · {name}',
  'alert.setPoint': '盘点 · {name}',
  'alert.breakPoint': '破发点 · {name}',
  'alert.decidingPoint': '决胜分（平分决胜一分）',
  'alert.gamePoint': '局点 · {name}',
  'alert.tbPoint': '抢七第 {n} 分',
  'alert.tbPointN': '抢{target} 第 {m} 分',
  'alert.nextChangeEnds': '下一局结束后换边',
  'alert.paused': '计时已暂停',

  // 补标记抽屉
  'supp.title': '补充标记 · 第 {seq} 分（{name} 得分）',
  'supp.note': '所有标记都作用于刚才这一分，以得分方视角记录，选完点「完成」收起。',
  'supp.howLabel': '得分方式（这一分如何结束）',
  'supp.serveLabel': '发球事件（这一分的发球过程）',
  'supp.letPlus': '擦网重发 +1（当前 {n}）',
  'supp.fix': '纠正',
  'supp.undoPoint': '撤销本分',

  // 详细模式草稿抽屉
  'draft.title': '记一分 · {name}得分',
  'draft.serveLabel': '发球（{name}发球）',
  'draft.secondIn': '二发进球',
  'draft.secondFault': '二发失误（双误）',
  'draft.secondFaultTitle': '发球方得分，不可能是双误',
  'draft.howLabel': '该分结束方式',
  'draft.confirm': '确认记录',
  'draft.speechNote': '记录后自动语音报分',

  // 场地图
  'court.aria': '发球示意图：{side}发球，高亮对角接发区',
  'court.sideDeuce': '平分区',
  'court.sideAd': '占先区',
  'court.serviceBox': '接发区',
  'court.server': '发球位',
  'court.umpire': '裁判椅',
  'court.legend1': '平分区 = 发球员右手边 · 虚线 = 发球方向',
  'court.legend2': '圆点色 = 发球方 · 色块色 = 接发方 · 左右区以裁判椅为参照',

  // 统计页
  'stats.title': '整场统计',
  'stats.points': '共 {n} 分',
  'stats.finished': '已结束',
  'stats.inProgress': '进行中',
  'stats.setScores': '各盘比分',
  'stats.setN': '第 {n} 盘',
  'stats.tb': '（抢七 {a}-{b}）',
  'stats.tbN': '（抢{n} {a}-{b}）',
  'stats.won': '{name} 胜',
  'stats.m.points': '总得分',
  'stats.m.games': '局数',
  'stats.m.sets': '盘数',
  'stats.m.firstIn': '一发成功率',
  'stats.m.firstWon': '一发得分率',
  'stats.m.secondWon': '二发得分率',
  'stats.m.ace': 'ACE',
  'stats.m.df': '双误',
  'stats.m.sw': '发球直得',
  'stats.m.winners': '制胜分',
  'stats.m.ue': '非受迫失误',
  'stats.m.fe': '受迫失误',
  'stats.m.hold': '发球局保发',
  'stats.m.bp': '破发点转化',
  'stats.empty': '还没有记录任何一分，先去记分页开始吧。',
  'history.gameHeading': '第 {set} 盘 第 {game} 局',

  // 历史页
  'history.title': '逐分历史',
  'history.meta': '共 {n} 分 · 从新到旧 · 点任意一条可修改标记',
  'history.empty': '暂无记录。',
  'history.pureHint': '纯净模式：不记录得分方式，点击历史条目不能修改标记。',
  'history.setGame': '第{set}盘 第{game}局',
  'history.serving': '{name}发球',
  'history.leftRight': '左 : 右',
  'history.posLeft': '比分在左',
  'history.posRight': '比分在右',
  'history.gameOver': '本局结束',
  'history.tiebreakTag': '抢七',
  'history.tiebreakTagN': '抢{n}',
  'history.matchOver': '比赛已结束，{name} 获胜。',
  'history.editTitle': '修改第 {seq} 分 · {name} 得分',
  'history.editNote':
    '只能改这一分的标记（结束方式 / 发球事件），得分方和顺序不能改；改错了请到「更多」撤销或清空。',
  'history.howLabel': '得分方式（以得分方视角）',
  'history.serveLabel': '发球事件',
  'history.clearLets': '擦网清零',

  // 更多页
  'more.title': '设置与数据',
  'more.modeTitle': '记分模式',
  'more.modeQuick': '快速模式（先记分后补标记）',
  'more.modeDetailed': '详细模式（每分先选细节）',
  'more.modePureHint': '纯净模式下只记比分，不询问细节，记分模式暂不生效。',
  'scoring.subPure': '只记比分',
  'more.extras': '辅助功能',
  'more.langLabel': '语言',
  'more.speech': '语音报分（每分结束后朗读比分）',
  'more.light': '浅色模式（户外阳光下更清晰）',
  'more.autoSheet': '得分后自动弹出补标记抽屉（快速模式，默认关闭）',
  'more.pure': '纯净模式（只记比分，不记得分方式与统计）',
  'more.pureHint':
    '开启后每分只记比分：不再询问 ACE / 双误等得分方式，统计页不再展示技术统计；可随时关闭。',
  'more.autoHint':
    '数据会自动暂存在本浏览器（localStorage），刷新不丢失；可随时导出 JSON 自行保存。',
  'more.avatarTitle': '选手头像',
  'more.newMatchHint': '当前比赛可以选择保留（存入存档）或放弃。',
  'newMatch.title': '开始新比赛',
  'newMatch.curTitle': '当前比赛',
  'newMatch.keepMatch': '保留（存入存档）',
  'newMatch.dropMatch': '放弃（不保存）',
  'newMatch.dropWarn': '放弃后当前比分将被清除，无法恢复。',
  'newMatch.keepTitle': '新比赛沿用',
  'newMatch.keepPlayers': '保留选手数据（姓名、头像、颜色等）',
  'newMatch.keepFormat': '保留比赛赛制',
  'newMatch.go': '进入比赛设置',
  'preset.title': '预设赛制',
  'preset.hint': '先配置好赛制并保存，之后开赛可直接选用。',
  'preset.save': '保存当前赛制为预设',
  'preset.namePlaceholder': '预设名称，如：俱乐部周末赛',
  'preset.empty': '还没有预设赛制，可在赛前设置的「赛制」步骤保存。',
  'preset.apply': '应用',
  'preset.defaultName': '我的赛制',
  'preset.saved': '已保存预设「{name}」',
  'setup.pure': '纯净模式（只记比分，不记得分方式与统计）',
  'setup.presetTitle': '预设赛制',
  'setup.presetUse': '使用',
  'setup.presetDelete': '删除',
  'setup.presetNamePlaceholder': '输入名称保存为预设',
  'setup.presetSave': '保存为预设',
  'setup.presetApplied': '已应用预设「{name}」',
  'scoring.tapName': '点击名字可修改',
  'scoring.editPlayer': '编辑选手',
  'color.title': '选择颜色',
  'stats.pureHint': '纯净模式下未记录得分方式，因此没有技术统计。',
  'more.earlyTitle': '提前结束（退赛 / 弃权）',
  'more.earlyRecorded': '本场已登记为{reason}，{name} 一方获胜。',
  'more.earlyNote': '备注：{note}',
  'more.earlyCancel': '取消提前结束，继续比赛',
  'more.earlyWinner': '获胜方',
  'more.earlyReason': '原因',
  'more.oppRetired': '对手退赛',
  'more.oppDefault': '对手弃权',
  'more.earlyNotePlaceholder': '备注（可选，如：第二盘 3-4 时因伤退赛）',
  'more.earlyRecord': '登记提前结束',
  'more.earlyNotNeeded': '比赛已正常结束，无需登记。',
  'more.earlyDone': '已登记提前结束；点「撤销一分」或下面的按钮可以取消',
  'more.earlyCleared': '已取消提前结束，比赛继续',
  'more.exportTitle': '导出比赛数据',
  'more.copy': '复制 JSON',
  'more.download': '下载 .json 文件',
  'more.copied': '已复制到剪贴板',
  'more.copiedCompat': '已复制（兼容模式）',
  'more.copyFailed': '复制失败，请手动全选复制',
  'more.importTitle': '导入比赛数据',
  'more.importPlaceholder': '粘贴之前导出的 JSON 文本，或用下面的按钮选择 .json 文件',
  'more.importBtn': '导入并恢复',
  'more.importFile': '选择 .json 文件',
  'more.importHint':
    '导入会覆盖当前比赛；当前比赛已有分数时会先自动存入存档，不会直接丢失。格式不对的数据会被拒绝并说明原因。',
  'more.importOk': '导入成功，已恢复比赛{extra}，正在跳转到记分页…',
  'more.importArchived': '（原比赛已自动存档）',
  'more.importDropped': '，丢弃 {n} 分多余记录',
  'more.importFailed': '导入失败',
  'more.fileLoaded': '已读取文件 {name}，确认内容后点「导入并恢复」',
  'more.fileFailed': '读取文件失败',
  'more.archiveTitle': '存档（{n} / 50）',
  'more.archiveSave': '把当前比赛存入存档',
  'more.archiveEmpty':
    '还没有存档。开始新比赛、导入、恢复存档或改赛制时，当前比赛都会自动存一份到这里。',
  'more.archiveMeta': '{time} · {mode} · {n} 分{ended}',
  'more.archiveEarly': ' · 提前结束',
  'more.restore': '恢复',
  'more.export': '导出',
  'more.delete': '删除',
  'more.archived': '已存入存档',
  'more.archiveNone': '没有可存档的比赛',
  'more.archiveDeleted': '已删除存档',
  'more.actionsTitle': '比赛操作',
  'more.undoEarly': '撤销提前结束',
  'more.undoLast': '撤销最近一分',
  'more.clearConfirm': '确认清空比分',
  'more.showJson': '查看 JSON',
  'more.hideJson': '收起 JSON',
  'more.confirmDelete': '确认删除',
  'more.deleteArchiveConfirm': '删除存档「{name}」？不可恢复。',
  'more.clear': '清空比分（保留选手与赛制）',
  'more.newMatch': '开始新比赛',

  // 支持作者 / 首访信件 / 悬浮球
  'fab.charge': '鼓励一下',
  'fab.theme': '亮暗切换',
  'fab.share': '分享',
  'fab.authorSite': '作者官网',
  'fab.lang': '中英切换',
  'fab.linkCopied': '链接已复制',
  'fab.shareFail': '复制失败，请手动复制地址栏链接',
  'letter.title': '来自作者的一封信',
  'letter.p1': '你好呀，我是这个计分器的作者 🎾',
  'letter.p2': '我是一名程序员，也是个网球爱好者。考下裁判员证后第一次执裁业余比赛，才发现业余裁判的不容易：选手对不上脸、没有边裁和鹰眼，一天连裁几场，全靠脑子记谁发球、现在几分 💻',
  'letter.p3': '于是有了这个小程序——希望能让每一次业余执裁都省心一点。',
  'letter.p4': '本项目完全开源、免费，你的每一分数据都只存在自己的设备上 🔒 如果它帮到了你，欢迎「为爱充电」支持一下，全部自愿，多少都是心意 ❤️',
  'letter.p5': '感谢每一位热爱网球的你 🙏',
  'letter.later': '稍后再说',
  'letter.charge': '给作者发电 ❤️',
  'letter.signature': '—— 一个爱网球的程序员',
  'support.title': '给作者发电',
  'support.sub': '开源免费 · 充电完全自愿 · 感谢每一份心意',
  'support.wechat': '微信支付',
  'support.alipay': '支付宝',
  'support.wechatHint': '微信扫一扫',
  'support.alipayHint': '支付宝扫一扫',
  'support.close': '关闭',
  'support.readLetter': '作者的信 ✉️',
  'support.hint': '打开微信 / 支付宝扫一扫，选择对应二维码即可',

  // 赛前设置
  'setup.step1': '1 赛制',
  'setup.step2': '2 选手',
  'setup.step3': '3 开赛',
  'setup.defaultPlayer': '选手{n}',
  'setup.whoServes': '谁先发球',
  'setup.whoServesTeamA': '（A 队）',
  'setup.firstServerTeamA': 'A 队先发球的选手',
  'setup.firstServerTeamB': 'B 队先发球的选手',
  'setup.sidesLabel': '场地站位（示意图视角，换边后自动交换）',
  'setup.sideLeft': '{name} 在左半场',
  'setup.sideRight': '{name} 在右半场',
  'setup.formatSummaryLabel': '本场比赛制',
  'setup.hint':
    '提示：记分中可随时点「撤销一分」纠正误操作；换边、发球方、局点等状态会自动提示，场地图会随换边自动交换站位。',
  'setup.back': '上一步',
  'setup.next': '下一步',
  'setup.start': '开始比赛',

  // 选手编辑
  'editor.avatarHint': '点头像可拍照、选照片或换颜色',
  'editor.namePlaceholder': '输入名字',
  'editor.customPlaceholder': '自定义特征，回车添加',
  'editor.add': '添加',
  'editor.notePlaceholder': '备注（选填），如：红衣、发球上网多',

  // 头像
  'avatar.take': '拍照',
  'avatar.gallery': '从相册选',
  'avatar.remove': '删除',
  'avatar.flip': '切换镜头',
  'avatar.errDenied': '未获得摄像头权限，请在浏览器地址栏允许访问摄像头',
  'avatar.errNotFound': '未检测到摄像头',
  'avatar.errOpen': '无法打开摄像头，可改用「从相册选」',
  'avatar.errCapture': '截图失败',
  'avatar.errRead': '读取图片失败',
  'avatar.errNoCanvas': '当前浏览器不支持图片处理',
  'avatar.errNotImage': '请选择图片文件',
  'avatar.errBadImage': '无法读取这张图片，请换一张 JPG 或 PNG',
  'avatar.errNotReady': '摄像头画面尚未就绪',

  // 本地存储提示
  'storage.quotaCleaned': '本地存储空间不足，已自动清理最旧的存档',
  'storage.quota': '本地存储空间不足，最新比分可能没有保存，请导出 JSON 备份或删除旧存档',
  'storage.unavailable': '本地存储不可用（可能是隐私模式），最新比分不会保存',

  // 数据校验 / 导入错误
  'err.noConfig': '缺少 config 字段',
  'err.mode': 'config.mode 必须是 singles 或 doubles',
  'err.setsToWin': 'config.setsToWin 必须是 1–5 的整数',
  'err.gamesPerSet': 'config.gamesPerSet 必须是 1–20 的整数',
  'err.noAd': 'config.noAd 必须是布尔值',
  'err.tbNoAd': 'config.tbNoAd 必须是布尔值',
  'err.tbRule': 'config.tbRule 必须是 winBy2 / firstTo',
  'err.tbTarget': 'config.tbTarget 必须是 1–99 的整数',
  'err.tiebreakSets': 'config.tiebreakSets 必须是布尔值',
  'err.tbSetChangeEnds': 'config.tbSetChangeEnds 必须是布尔值',
  'err.finalSetFormat': 'config.finalSetFormat 必须是 tb5 / tiebreak / super_tb / long',
  'err.firstServer': 'config.firstServer 必须是 0 或 1',
  'err.firstServerPlayer': 'config.firstServerPlayer 必须是 [0|1, 0|1]',
  'err.team0Left': 'config.team0Left 必须是布尔值',
  'err.changeEnds': 'config.changeEnds 必须是布尔值',
  'err.changeEndsRule': 'config.changeEndsRule 必须是 standard / perSet / tbOnly / never',
  'err.noPlayers': '缺少 players 字段',
  'err.playerCount': '选手数量应为 {want} 人，当前 {got} 人',
  'err.playerName': '第 {n} 位选手缺少 name',
  'err.playerColor': '第 {n} 位选手的颜色「{color}」不在调色板中',
  'err.noLog': '缺少 log 字段',
  'err.logItem': 'log 第 {n} 条不是对象',
  'err.logWinner': 'log 第 {n} 条的 winner 值非法',
  'err.logServer': 'log 第 {n} 条的 server 值非法',
  'err.endedFormat': 'ended 字段格式非法',
  'err.endedWinner': 'ended.winner 必须是 0 或 1',
  'err.endedReason': 'ended.reason 必须是 retired 或 default',
  'err.empty': '数据为空',
  'err.version': '数据格式或版本不支持（需要 version 1）',
  'err.json': 'JSON 解析失败，请检查文本内容',
  'err.noMatch': '当前没有比赛',
} as const

export type MessageKey = keyof typeof zh

const en: Record<MessageKey, string> = {
  'common.player': 'Player',
  'common.sep': ' | ',
  'common.cancel': 'Cancel',
  'common.done': 'Done',
  'common.on': 'On',
  'common.off': 'Off',

  'app.title': 'Tennis Referee',

  'nav.scoring': 'Scoring',
  'nav.stats': 'Stats',
  'nav.history': 'History',
  'nav.more': 'More',

  'mode.singles': 'Singles',
  'mode.doubles': 'Doubles',

  'team.side': 'Side {team}',
  'team.team': 'Team {team}',
  'team.teamPlayer': 'Team {team} · {n}',
  'team.teamPlayerShort': '{team}{n}',

  'format.sets': 'Best of {bestOf}',
  'format.ad': 'Advantage',
  'format.noAd': 'No-ad',
  'format.setsLabel': 'Sets',
  'format.set1': '1 set',
  'format.set2': 'Best of 3',
  'format.set3': 'Best of 5',
  'format.gamesLabel': 'Games per set',
  'format.gamesLabelTb': 'Games per set (tiebreak at {n}-{n})',
  'format.first3': 'First to 3',
  'format.first4': 'First to 4',
  'format.first6': 'First to 6',
  'format.adLabel': 'Scoring',
  'format.adLong': 'Advantage (AD)',
  'format.noAdShort': 'No-ad',
  'format.noAdLong': 'No-ad (deciding point at deuce)',
  'format.finalLabel': 'Final set format',
  'format.finalOnly': ' (the only set)',
  'format.tb5Short': '5-pt TB',
  'format.tb7Short': 'TB to 7',
  'format.tb5': 'TB to 5',
  'format.tb': 'Tiebreak',
  'format.tb7': 'TB to 7',
  'format.superTb': 'Super TB',
  'format.superTb10': 'Super TB (10)',
  'format.long': 'Long set',
  'format.long2': 'Long set (win by 2 games)',
  'format.tbRuleLabel': 'Tiebreak decider rule',
  'format.tbSetsLabel': 'Match format',
  'format.tbSetsOff': 'Regular sets',
  'format.tbSetsOn': 'Tiebreak sets',
  'format.tbSetsHint': 'Each set starts directly as a tiebreak; games-per-set does not apply',
  'format.tbTargetLabel': 'Tiebreak target',
  'format.tb11': 'TB to 11',
  'format.tbTargetN': 'TB to {n}',
  'format.custom': 'Custom',
  'format.tbSetChangeEndsLabel': 'Change ends between sets',
  'setup.moreRules': 'More rules',
  'setup.moreRulesHint': 'Tiebreak decider rule, change ends and pure mode',
  'setup.presetsTitle': 'Format presets',
  'setup.presetsShow': 'Manage format presets',
  'setup.saveCurrentAsPreset': 'Save current format as preset',
  'format.tbWinBy2': 'Win by 2',
  'format.tbNoAd': '1-pt decider (sudden death)',
  'format.tbNoAdShort': 'TB 1-pt decider',
  'format.tbFirstToShort': '1-pt decider',
  'format.finalShort': 'Final set: {fmt}',
  'format.changeEndsLabel': 'Change of ends',
  'format.ceStandard': 'Standard',
  'format.cePerSet': 'Per set',
  'format.ceTbOnly': 'TB only',
  'format.ceNever': "Don't change",
  'format.ceHintStandard': 'Change ends after odd games; every 6 points in a tiebreak; between sets by total games parity',
  'format.ceHintPerSet': 'Change ends only between sets — not during a set or tiebreak (common in campus & club play)',
  'format.ceHintTbOnly': 'Change ends only every 6 points inside a tiebreak, never between games or sets (fast TB formats)',
  'format.ceHintNever': "No change of ends for the whole match (internal & casual play)",
  'format.firstServer': 'First server',
  'format.firstServerTeamA': 'Team A first server',
  'format.firstServerTeamB': 'Team B first server',
  'format.apply': 'Apply format',
  'format.configTitle': 'Format & serve (editable mid-match)',
  'format.configHint':
    'Changing the format replays the existing points under the new rules (server, games and sets are recalculated). If there are points already, the current match is archived first; if the match is already decided under the new rules, the extra points are dropped. Singles / doubles cannot be changed here.',
  'format.updated': 'Format updated',
  'format.updateFailed': 'Failed to update format',
  'format.archived': 'the previous match was archived',
  'format.dropped': 'the match ended earlier under the new format, so the last {n} points were dropped',

  'end.unknown': 'Untagged',
  'end.ace': 'Ace',
  'end.double_fault': 'Double fault',
  'end.serve_winner': 'Service winner',
  'end.winner': 'Winner',
  'end.unforced_error': 'Opponent unforced error',
  'end.forced_error': 'Opponent forced error',
  'chip.unknown': 'Untagged',
  'chip.ace': 'Ace',
  'chip.double_fault': 'Double fault',
  'chip.serve_winner': 'Service winner',
  'chip.winner': 'Winner',
  'chip.unforced_error': 'Opp. unforced error',
  'chip.forced_error': 'Opp. forced error',
  'chip.clear': 'Clear tag',

  'reason.retired': 'Retirement',
  'reason.default': 'Default',

  'color.red': 'Red',
  'color.blue': 'Blue',
  'color.green': 'Green',
  'color.amber': 'Amber',
  'color.purple': 'Purple',
  'color.teal': 'Teal',
  'color.pink': 'Pink',
  'color.gray': 'Gray',

  'speech.matchOver': 'Game, set and match. {name} wins.',
  'speech.game': 'Game, {name}. Games {a} to {b}.',
  'speech.set': 'Set, {name}, {a} to {b}. Sets {sa} to {sb}.',
  'speech.tb': '{name} takes the tiebreak, games {a} to {b}.',

  'scoring.clockTitle': 'Match time (paused time is not counted)',
  'scoring.pause': 'Pause',
  'scoring.resume': 'Resume',
  'scoring.undo': 'Undo',
  'scoring.undoEnd': 'Undo end',
  'scoring.colSets': 'Sets',
  'scoring.colGames': 'Games',
  'scoring.colPoints': 'Pts',
  'scoring.serving': 'Serve',
  'scoring.deuceCourt': 'Deuce court',
  'scoring.adCourt': 'Ad court',
  'scoring.left': 'left',
  'scoring.right': 'right',
  'scoring.sideNote': ' ({side})',
  'scoring.pointBtn': '{name} wins the point',
  'scoring.subQuick': 'Tap, then tag the point',
  'scoring.subDetailed': 'Tap to choose the details',
  'scoring.tagLast': 'Tag last point',
  'scoring.tagTarget': 'Point {seq} · {name} won · Now: {endType}',
  'scoring.firstServeFault': '1st serve fault',
  'scoring.firstServeIn': '1st serve in',
  'scoring.lets': 'Let ×{n}',
  'scoring.tagEmpty': 'No points yet — tap a button above',
  'scoring.chipsHint': "How the point ended (from the winner's side)",
  'scoring.letPlus': 'Let +1',
  'scoring.letMinus': 'Let -1',
  'scoring.chipsHint2': 'Serve events are also saved on the last point: tap again to undo, -1 or clear lets',
  'scoring.thisGame': 'This game',
  'scoring.noRecord': 'None yet',
  'scoring.wonShort': 'point',
  'scoring.miniFirstServe': '1st serve in',
  'scoring.miniAceDf': 'Aces / DFs',
  'scoring.miniWinErr': 'Winners / UEs',

  'alert.matchOver': 'Match over · {name} wins',
  'alert.matchOverHow': ' ({reason}{note})',
  'scoring.overViewStats': 'View stats',
  'scoring.overNewMatch': 'New match',
  'scoring.pausedHint': 'Match paused — tap Resume to continue',
  'scoring.resumeShort': 'Resume',
  'alert.note': ': {note}',
  'alert.changeEnds': 'Change ends (the court diagram has already switched)',
  'alert.changeEndsTb': ' (every 6 points in the tiebreak)',
  'alert.changeEndsTbN': ' (every 6 points in the TB to {target})',
  'alert.matchPoint': 'Match point · {name}',
  'alert.setPoint': 'Set point · {name}',
  'alert.breakPoint': 'Break point · {name}',
  'alert.decidingPoint': 'Deciding point (one point decides it)',
  'alert.gamePoint': 'Game point · {name}',
  'alert.tbPoint': 'Tiebreak, point {n}',
  'alert.tbPointN': 'TB to {target}, point {m}',
  'alert.nextChangeEnds': 'Change ends after this game',
  'alert.paused': 'Clock paused',

  'supp.title': 'Tag point {seq} ({name} won)',
  'supp.note': 'All tags apply to the point just played, from the winner\'s side. Tap "Done" to close.',
  'supp.howLabel': 'How the point ended',
  'supp.serveLabel': 'Serve events',
  'supp.letPlus': 'Let +1 (now {n})',
  'supp.fix': 'Fix',
  'supp.undoPoint': 'Undo this point',

  'draft.title': 'Record point · {name}',
  'draft.serveLabel': 'Serve ({name} serving)',
  'draft.secondIn': '2nd serve in',
  'draft.secondFault': '2nd serve fault (double fault)',
  'draft.secondFaultTitle': "The server won the point, so it can't be a double fault",
  'draft.howLabel': 'How the point ended',
  'draft.confirm': 'Confirm',
  'draft.speechNote': 'The score will be announced after recording',

  'court.aria': 'Serve diagram: serving from the {side}, target service box highlighted',
  'court.sideDeuce': 'deuce court',
  'court.sideAd': 'ad court',
  'court.serviceBox': 'Service box',
  'court.server': 'Server',
  'court.umpire': 'Umpire',
  'court.legend1': "Deuce court = server's right-hand side · dashed line = serve direction",
  'court.legend2': 'Dot color = server · box color = receiver · left/right as seen from the umpire chair',

  'stats.title': 'Match stats',
  'stats.points': '{n} points',
  'stats.finished': 'Finished',
  'stats.inProgress': 'In progress',
  'stats.setScores': 'Set scores',
  'stats.setN': 'Set {n}',
  'stats.tb': ' (tiebreak {a}-{b})',
  'stats.tbN': ' (tiebreak to {n} {a}-{b})',
  'stats.won': '{name} won',
  'stats.m.points': 'Total points',
  'stats.m.games': 'Games',
  'stats.m.sets': 'Sets',
  'stats.m.firstIn': '1st serve in',
  'stats.m.firstWon': '1st serve points won',
  'stats.m.secondWon': '2nd serve points won',
  'stats.m.ace': 'Aces',
  'stats.m.df': 'Double faults',
  'stats.m.sw': 'Service winners',
  'stats.m.winners': 'Winners',
  'stats.m.ue': 'Unforced errors',
  'stats.m.fe': 'Forced errors',
  'stats.m.hold': 'Service games won',
  'stats.m.bp': 'Break points converted',
  'stats.empty': 'No points recorded yet. Head to the Scoring tab to start.',
  'history.gameHeading': 'Set {set} · Game {game}',

  'history.title': 'Point history',
  'history.meta': '{n} points · newest first · tap a point to edit its tags',
  'history.empty': 'No points yet.',
  'history.pureHint': 'Pure mode: shot tags were not recorded, so entries cannot be edited.',
  'history.setGame': 'Set {set} · Game {game}',
  'history.serving': '{name} serving',
  'history.leftRight': 'left : right',
  'history.posLeft': 'score on the left',
  'history.posRight': 'score on the right',
  'history.gameOver': 'Game over',
  'history.tiebreakTag': 'Tiebreak',
  'history.tiebreakTagN': 'TB to {n}',
  'history.matchOver': 'Match over. {name} wins.',
  'history.editTitle': 'Edit point {seq} · {name} won',
  'history.editNote':
    'Only this point\'s tags can be changed (how it ended / serve events). The winner and the order cannot be changed here — use Undo or Clear in "More" if needed.',
  'history.howLabel': "How the point ended (from the winner's side)",
  'history.serveLabel': 'Serve events',
  'history.clearLets': 'Clear lets',

  'more.title': 'Settings & data',
  'more.modeTitle': 'Scoring mode',
  'more.modeQuick': 'Quick (score first, tag later)',
  'more.modeDetailed': 'Detailed (choose details first)',
  'more.modePureHint': 'Pure mode only records the score and skips details, so scoring mode has no effect until Pure mode is off.',
  'scoring.subPure': 'Score only',
  'more.extras': 'Extras',
  'more.langLabel': 'Language',
  'more.speech': 'Voice announcements (read the score after each point)',
  'more.light': 'Light mode (clearer in bright sun)',
  'more.autoSheet': 'Auto-open the tag sheet after each point (quick mode, off by default)',
  'more.pure': 'Pure mode (score only — no shot tags, no stats)',
  'more.pureHint':
    'When on, each point only records the score: no ACE / double-fault tags, and the stats page hides technical stats. Turn off anytime.',
  'more.autoHint':
    'Data is saved automatically in this browser (localStorage) and survives reloads. Export JSON anytime to keep your own copy.',
  'more.avatarTitle': 'Player photos',
  'more.newMatchHint': 'Choose to keep the current match (archived) or discard it.',
  'newMatch.title': 'Start a new match',
  'newMatch.curTitle': 'Current match',
  'newMatch.keepMatch': 'Keep (archive it)',
  'newMatch.dropMatch': 'Discard (not saved)',
  'newMatch.dropWarn': 'The current score will be cleared and cannot be recovered.',
  'newMatch.keepTitle': 'Carry over to the new match',
  'newMatch.keepPlayers': 'Keep player data (names, photos, colors…)',
  'newMatch.keepFormat': 'Keep the match format',
  'newMatch.go': 'Open match setup',
  'preset.title': 'Format presets',
  'preset.hint': 'Configure a format once, save it, then pick it directly for future matches.',
  'preset.save': 'Save current format as a preset',
  'preset.namePlaceholder': 'Preset name, e.g. Club weekend',
  'preset.empty': 'No presets yet. Save one from the "Format" step in match setup.',
  'preset.apply': 'Apply',
  'preset.defaultName': 'My format',
  'preset.saved': 'Preset "{name}" saved',
  'setup.pure': 'Pure mode (score only — no shot tags, no stats)',
  'setup.presetTitle': 'Format presets',
  'setup.presetUse': 'Use',
  'setup.presetDelete': 'Delete',
  'setup.presetNamePlaceholder': 'Name it and save as a preset',
  'setup.presetSave': 'Save as preset',
  'setup.presetApplied': 'Preset "{name}" applied',
  'scoring.tapName': 'Tap a name to edit it',
  'scoring.editPlayer': 'Edit player',
  'color.title': 'Pick a color',
  'stats.pureHint': 'Pure mode was on, so shot tags were not recorded and there are no technical stats.',
  'more.earlyTitle': 'Early end (retirement / default)',
  'more.earlyRecorded': 'This match is recorded as: {reason}. {name} wins.',
  'more.earlyNote': ' Note: {note}',
  'more.earlyCancel': 'Cancel early end, resume match',
  'more.earlyWinner': 'Winner',
  'more.earlyReason': 'Reason',
  'more.oppRetired': 'Opponent retired',
  'more.oppDefault': 'Opponent defaulted',
  'more.earlyNotePlaceholder': 'Note (optional), e.g. retired injured at 3-4 in the second set',
  'more.earlyRecord': 'Record early end',
  'more.earlyNotNeeded': 'The match is already over; nothing to record.',
  'more.earlyDone': 'Early end recorded. Tap "Undo" or the button below to cancel.',
  'more.earlyCleared': 'Early end cancelled. The match continues.',
  'more.exportTitle': 'Export match data',
  'more.copy': 'Copy JSON',
  'more.download': 'Download .json file',
  'more.copied': 'Copied to clipboard',
  'more.copiedCompat': 'Copied (compatibility mode)',
  'more.copyFailed': 'Copy failed — select the text and copy manually',
  'more.importTitle': 'Import match data',
  'more.importPlaceholder': 'Paste the exported JSON here, or pick a .json file with the button below',
  'more.importBtn': 'Import and restore',
  'more.importFile': 'Choose .json file',
  'more.importHint':
    'Importing replaces the current match. If it already has points, it is archived first, so nothing is lost. Invalid data is rejected with an explanation.',
  'more.importOk': 'Import successful. Match restored{extra}. Opening the scoring page…',
  'more.importArchived': ' (the previous match was archived)',
  'more.importDropped': ', {n} extra points dropped',
  'more.importFailed': 'Import failed',
  'more.fileLoaded': 'Loaded {name}. Check the content, then tap "Import and restore"',
  'more.fileFailed': 'Failed to read the file',
  'more.archiveTitle': 'Archive ({n} / 50)',
  'more.archiveSave': 'Archive current match',
  'more.archiveEmpty':
    'No archives yet. Starting a new match, importing, restoring an archive or changing the format all save the current match here automatically.',
  'more.archiveMeta': '{time} · {mode} · {n} points{ended}',
  'more.archiveEarly': ' · ended early',
  'more.restore': 'Restore',
  'more.export': 'Export',
  'more.delete': 'Delete',
  'more.archived': 'Archived',
  'more.archiveNone': 'No match to archive',
  'more.archiveDeleted': 'Archive deleted',
  'more.actionsTitle': 'Match actions',
  'more.undoEarly': 'Undo early end',
  'more.undoLast': 'Undo last point',
  'more.clearConfirm': 'Confirm clear',
  'more.showJson': 'View JSON',
  'more.hideJson': 'Hide JSON',
  'more.confirmDelete': 'Confirm delete',
  'more.deleteArchiveConfirm': 'Delete archive "{name}"? This cannot be undone.',
  'more.clear': 'Clear score (keep players and format)',
  'more.newMatch': 'New match',

  'fab.charge': 'Support the author',
  'fab.theme': 'Theme',
  'fab.share': 'Share',
  'fab.authorSite': "Author's site",
  'fab.lang': 'Language',
  'fab.linkCopied': 'Link copied',
  'fab.shareFail': 'Copy failed, please copy the URL manually',
  'letter.title': 'A letter from the author',
  'letter.p1': 'Hi, I am the author of this scoring app 🎾',
  'letter.p2': 'I am a programmer and a tennis fan. After getting my referee certificate, I refereed my first amateur match and realized how hard it is: unfamiliar players, no line judges, no Hawk-Eye, several matches a day — everything kept in your head 💻',
  'letter.p3': 'So I built this little app — hoping every amateur match runs a bit smoother.',
  'letter.p4': 'The project is fully open source and free, and your data never leaves your device 🔒 If it helped you, feel free to buy me a coffee — entirely optional, any amount means a lot ❤️',
  'letter.p5': 'Thanks for loving tennis 🙏',
  'letter.later': 'Maybe later',
  'letter.charge': 'Support the author ❤️',
  'letter.signature': '— a programmer who loves tennis',
  'support.title': 'Support the author',
  'support.sub': 'Open source and free · Support is optional · Thank you',
  'support.wechat': 'WeChat Pay',
  'support.alipay': 'Alipay',
  'support.wechatHint': 'Scan with WeChat',
  'support.alipayHint': 'Scan with Alipay',
  'support.close': 'Close',
  'support.readLetter': 'The letter ✉️',
  'support.hint': 'Open WeChat / Alipay scan and pick the matching code',

  'setup.step1': '1 Format',
  'setup.step2': '2 Players',
  'setup.step3': '3 Start',
  'setup.defaultPlayer': 'Player {n}',
  'setup.whoServes': 'Who serves first',
  'setup.whoServesTeamA': ' (Team A)',
  'setup.firstServerTeamA': 'Team A first server',
  'setup.firstServerTeamB': 'Team B first server',
  'setup.sidesLabel': 'Court sides (as in the diagram; they swap automatically at change of ends)',
  'setup.sideLeft': '{name} on the left',
  'setup.sideRight': '{name} on the right',
  'setup.formatSummaryLabel': 'Match format',
  'setup.hint':
    'Tip: tap "Undo" anytime to fix a mistake. Change of ends, the server and game point are announced automatically, and the court diagram swaps sides for you.',
  'setup.back': 'Back',
  'setup.next': 'Next',
  'setup.start': 'Start match',

  'editor.avatarHint': 'Tap the avatar to take a photo, pick one, or change color',
  'editor.namePlaceholder': 'Enter name',
  'editor.customPlaceholder': 'Custom trait, press Enter to add',
  'editor.add': 'Add',
  'editor.notePlaceholder': 'Note (optional), e.g. red shirt, serve and volley',

  'avatar.take': 'Take photo',
  'avatar.gallery': 'From gallery',
  'avatar.remove': 'Remove',
  'avatar.flip': 'Switch camera',
  'avatar.errDenied': 'Camera permission denied. Allow camera access in the address bar.',
  'avatar.errNotFound': 'No camera found',
  'avatar.errOpen': 'Could not open the camera. Try "From gallery" instead.',
  'avatar.errCapture': 'Capture failed',
  'avatar.errRead': 'Failed to read the image',
  'avatar.errNoCanvas': 'Image processing is not supported in this browser',
  'avatar.errNotImage': 'Please choose an image file',
  'avatar.errBadImage': "Couldn't read this image. Try another JPG or PNG.",
  'avatar.errNotReady': 'The camera feed is not ready yet',

  'storage.quotaCleaned': 'Browser storage is full. The oldest archives were removed automatically.',
  'storage.quota':
    'Browser storage is full. The latest score may not be saved — export JSON as a backup or delete old archives.',
  'storage.unavailable': 'Browser storage is unavailable (private mode?). The latest score will not be saved.',

  'err.noConfig': 'Missing "config" field',
  'err.mode': 'config.mode must be "singles" or "doubles"',
  'err.setsToWin': 'config.setsToWin must be an integer from 1 to 5',
  'err.gamesPerSet': 'config.gamesPerSet must be an integer from 1 to 20',
  'err.noAd': 'config.noAd must be a boolean',
  'err.tbNoAd': 'config.tbNoAd must be a boolean',
  'err.tbRule': 'config.tbRule must be "winBy2" or "firstTo"',
  'err.tbTarget': 'config.tbTarget must be an integer from 1 to 99',
  'err.tiebreakSets': 'config.tiebreakSets must be a boolean',
  'err.tbSetChangeEnds': 'config.tbSetChangeEnds must be a boolean',
  'err.finalSetFormat': 'config.finalSetFormat must be "tb5", "tiebreak", "super_tb" or "long"',
  'err.firstServer': 'config.firstServer must be 0 or 1',
  'err.firstServerPlayer': 'config.firstServerPlayer must be [0|1, 0|1]',
  'err.team0Left': 'config.team0Left must be a boolean',
  'err.changeEnds': 'config.changeEnds must be a boolean',
  'err.changeEndsRule': 'config.changeEndsRule must be standard / perSet / tbOnly / never',
  'err.noPlayers': 'Missing "players" field',
  'err.playerCount': 'Expected {want} players, found {got}',
  'err.playerName': 'Player {n} has no "name"',
  'err.playerColor': 'Player {n} has a color "{color}" that is not in the palette',
  'err.noLog': 'Missing "log" field',
  'err.logItem': 'log entry {n} is not an object',
  'err.logWinner': 'log entry {n} has an invalid "winner"',
  'err.logServer': 'log entry {n} has an invalid "server"',
  'err.endedFormat': 'Invalid "ended" field',
  'err.endedWinner': 'ended.winner must be 0 or 1',
  'err.endedReason': 'ended.reason must be "retired" or "default"',
  'err.empty': 'The data is empty',
  'err.version': 'Unsupported data format or version (version 1 required)',
  'err.json': "Couldn't parse the JSON. Please check the text.",
  'err.noMatch': 'No current match',
}

const messages: Record<Lang, Record<MessageKey, string>> = { zh, en }

/** 当前界面语言（响应式：模板 / computed 里调用 t() 会自动追踪它） */
const lang = ref<Lang>('zh')

export function getLang(): Lang {
  return lang.value
}

export function setLang(l: Lang) {
  lang.value = l
}

/** 翻译一条文案；params 里的 {key} 占位符会被替换 */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const raw = messages[lang.value][key] ?? zh[key]
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (m, k: string) => (params[k] !== undefined ? String(params[k]) : m))
}

/** 给 Intl / 语音合成用的区域标记 */
export function locale(): string {
  return lang.value === 'en' ? 'en-US' : 'zh-CN'
}

export function endTypeLabel(endType: EndType): string {
  return t(`end.${endType}`)
}

export function endChipLabel(endType: EndType): string {
  return t(`chip.${endType}`)
}

export function endReasonLabel(reason: MatchEnd['reason']): string {
  return t(`reason.${reason}`)
}

export function modeLabel(mode: Mode): string {
  return t(mode === 'doubles' ? 'mode.doubles' : 'mode.singles')
}

/**
 * 记分牌顶部 / 统计页头部的赛制摘要（不含单双打，调用方自行拼接）。
 * 例：「3 盘 2 胜 · 先胜 6 局 · 占先制 · 决胜盘：抢七」
 *     整盘抢局：「3 盘 2 胜 · 抢11 · 1 分决胜 · 无占先」
 * 1 分决胜、非标准换边规则也会一并显示，避免同样写「3 盘 2 胜」的赛制看起来一样。
 */
export function formatLabel(config: MatchConfig): string {
  const sets = t('format.sets', { bestOf: config.setsToWin * 2 - 1, setsToWin: config.setsToWin })
  const ad = config.noAd ? t('format.noAd') : t('format.ad')
  const ce = changeEndsRuleOf(config)
  const cePart =
    ce === 'perSet'
      ? t('format.cePerSet')
      : ce === 'tbOnly'
        ? t('format.ceTbOnly')
        : ce === 'never'
          ? t('format.ceNever')
          : ''
  const firstTo = tbRuleOf(config) === 'firstTo'

  let parts: string[]
  if (config.tiebreakSets === true) {
    parts = [
      sets,
      t('format.tbTargetN', { n: tbTargetOf(config) }),
      firstTo ? t('format.tbFirstToShort') : t('format.tbWinBy2'),
      ad,
    ]
  } else {
    const g = config.gamesPerSet
    const games =
      g === 3 || g === 4 || g === 6
        ? t(('format.first' + g) as MessageKey)
        : `${t('format.gamesLabel')} ${g}`
    const fmt = config.finalSetFormat
    const finalText =
      fmt === 'tb5'
        ? t('format.tb5Short')
        : fmt === 'super_tb'
          ? t('format.superTb')
          : fmt === 'long'
            ? t('format.long')
            : t('format.tb7Short')
    parts = [sets, games, ad, t('format.finalShort', { fmt: finalText })]
    if (firstTo && fmt !== 'long') parts.push(t('format.tbFirstToShort'))
  }
  if (cePart) parts.push(cePart)
  return parts.join(' · ')
}

/** 预设赛制列表里的简短摘要：「单打 · 3盘2胜 · 每盘6局 · 抢七」 */
export function presetSummary(config: FormatPreset['config']): string {
  const target = typeof config.tbTarget === 'number' && config.tbTarget >= 1 ? config.tbTarget : undefined
  if (config.tiebreakSets) {
    // 整盘抢局：单抢七 / 三盘抢十一 这类形态
    const tb = target !== undefined
      ? t('format.tbTargetN', { n: target })
      : config.finalSetFormat === 'super_tb'
        ? t('format.superTb')
        : config.finalSetFormat === 'tb5'
          ? t('format.tb5Short')
          : t('format.tb')
    const rule = config.tbRule === 'firstTo' ? t('format.tbNoAd') : t('format.tbWinBy2')
    return [
      config.mode === 'doubles' ? t('mode.doubles') : t('mode.singles'),
      t('format.sets', { bestOf: config.setsToWin * 2 - 1, setsToWin: config.setsToWin }),
      tb,
      rule,
    ].join(' · ')
  }
  const known = config.gamesPerSet === 3 || config.gamesPerSet === 4 || config.gamesPerSet === 6
  const games = known
    ? t(('format.first' + config.gamesPerSet) as MessageKey)
    : `${t('format.gamesLabel')} ${config.gamesPerSet}`
  const parts = [
    config.mode === 'doubles' ? t('mode.doubles') : t('mode.singles'),
    t('format.sets', { bestOf: config.setsToWin * 2 - 1, setsToWin: config.setsToWin }),
    games,
    config.finalSetFormat === 'tb5'
      ? t('format.tb5Short')
      : config.finalSetFormat === 'tiebreak'
        ? t('format.tb')
        : config.finalSetFormat === 'super_tb'
          ? t('format.superTb')
          : t('format.long'),
  ]
  return parts.join(' · ')
}

const TEAM_LETTERS = ['A', 'B'] as const

export function teamSideLabel(team: 0 | 1): string {
  return t('team.side', { team: TEAM_LETTERS[team] })
}

export function teamLabel(team: 0 | 1): string {
  return t('team.team', { team: TEAM_LETTERS[team] })
}

/** 报分文字里用到的词（引擎保持纯函数，文字由这里按语言提供） */
export function callLabels(): CallLabels {
  if (lang.value !== 'en') return ZH_CALL_LABELS
  return {
    matchOver: 'Match over',
    tiebreak: 'Tiebreak',
    deuce: 'Deuce',
    decidingPoint: 'Deciding point',
    toServe: '{name} to serve',
    tbName: (target: number) => `TB (to ${target})`,
  }
}

/** 「林夏ACE」「林夏得分」 / "Lin Xia ace" "Lin Xia point" */
export function pointSummary(name: string, endType: EndType): string {
  if (lang.value === 'en') {
    return `${name} ${endType === 'unknown' ? t('scoring.wonShort') : endTypeLabel(endType).toLowerCase()}`
  }
  return `${name}${endType === 'unknown' ? t('scoring.wonShort') : endTypeLabel(endType)}`
}

/** 预设特征：数据里始终存中文原文，英文界面下只翻译显示 */
export const PRESET_TRAITS: readonly string[] = [
  '左手拍',
  '右手拍',
  '戴眼镜',
  '帽子',
  '长发',
  '胡须',
  '发带',
  '护腕',
  '反手切削',
  '上网型',
  '底线型',
] as const

const TRAIT_EN: Record<string, string> = {
  左手拍: 'Left-handed',
  右手拍: 'Right-handed',
  戴眼镜: 'Glasses',
  帽子: 'Cap',
  长发: 'Long hair',
  胡须: 'Beard',
  发带: 'Headband',
  护腕: 'Wristband',
  反手切削: 'Backhand slice',
  上网型: 'Serve & volley',
  底线型: 'Baseliner',
}

/** 特征显示名：预设特征按语言翻译，自定义特征原样显示 */
export function traitLabel(trait: string): string {
  if (lang.value !== 'en') return trait
  return TRAIT_EN[trait] ?? trait
}

export function colorName(key: string): string {
  return t(`color.${key}` as MessageKey)
}
