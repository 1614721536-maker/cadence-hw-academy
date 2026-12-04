import type { CheatEntry, DrcErrorEntry } from '../types';

export const ORCAD_CHEATS: CheatEntry[] = [
  // 原理图绘制
  {
    id: 'orcad-1',
    category: 'orcad',
    shortcut: 'W',
    command: 'Place Wire',
    title: '放置电气连线',
    detail: '绘制器件引脚间的电气导线；按住 Shift 可临时画任意角度斜线，建议常规电路全程保持 90° 正交走线。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-2',
    category: 'orcad',
    shortcut: 'N',
    command: 'Place Net Alias',
    title: '放置网络标号',
    detail: '给导线赋予网络名称（仅在当前原理图页内有效）；输入带数字后缀的名称后连续点击可自动递增编号。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-3',
    category: 'orcad',
    shortcut: 'J',
    command: 'Place Junction',
    title: '手动放置连接点',
    detail: '用于十字交叉导线需要电气相连的场景；T 字连接系统会自动生成节点，严禁在普通十字交叉处误放节点导致短路。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-4',
    category: 'orcad',
    shortcut: 'X',
    command: 'Place No Connect',
    title: '放置悬空标记（NC）',
    detail: '明确标注芯片不使用的输入或输出引脚，告诉 DRC 检查器该脚有意悬空，消除未连接引脚警告。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-5',
    category: 'orcad',
    shortcut: 'F',
    command: 'Place Power',
    title: '放置全局电源符号',
    detail: '放置 VCC/+3V3/+24V 等电源网络符号；注意电源符号默认全局跨页连通，隔离域电源务必修改唯一名称。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-6',
    category: 'orcad',
    shortcut: 'G',
    command: 'Place Ground',
    title: '放置全局地符号',
    detail: '快速调用常用接地符号（优先选用带显式名称的 CAPSYM 符号如 GND、GND_ISO、AGND，切勿留空名）。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-7',
    category: 'orcad',
    shortcut: 'T',
    command: 'Place Text',
    title: '放置说明注释文本',
    detail: '在原理图空白处编写电源树说明、阻抗要求、Layout 提示（如“紧靠芯片摆放”）和修订记录，方便交接评审。',
    group: '原理图绘制',
  },
  {
    id: 'orcad-8',
    category: 'orcad',
    shortcut: 'I / O / C',
    command: 'Zoom In / Out / Center',
    title: '视图放大、缩小与居中',
    detail: '按 I 放大、O 缩小、C 将当前光标位置快速移至屏幕中心；按住 Ctrl 滚动鼠标滚轮同样可平滑缩放。',
    group: '原理图绘制',
  },

  // 器件/属性操作
  {
    id: 'orcad-9',
    category: 'orcad',
    shortcut: 'P',
    command: 'Place Part',
    title: '放置原理图器件',
    detail: '打开右侧 Place Part 面板，从已加载的 .olb 符号库搜索并放置电阻、电容、IC 及自定义多 Part 器件。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-10',
    category: 'orcad',
    shortcut: 'R',
    command: 'Rotate',
    title: '逆时针旋转 90°',
    detail: '在放置或拖动器件、文字、端口时快速逆时针旋转 90°，提升摆图效率。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-11',
    category: 'orcad',
    shortcut: 'H / V',
    command: 'Mirror Horizontally / Vertically',
    title: '水平镜像与垂直镜像',
    detail: 'H 键水平翻转、V 键垂直翻转所选符号或端口，避免导线来回绕过器件本体。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-12',
    category: 'orcad',
    shortcut: 'Ctrl + E',
    command: 'Edit Properties',
    title: '打开属性表格编辑器',
    detail: '选中单个器件、多器件或整页后按 Ctrl+E，集中批量编辑 PCB Footprint、Value、MPN 与自定义 BOM 属性。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-13',
    category: 'orcad',
    shortcut: 'F4',
    command: 'Repeat Last Action',
    title: '重复上一步放置操作',
    detail: '放置一排等距导线、总线分支（Bus Entry）或递增网络标号时按 F4 可自动等步距连排复制，省时神器。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-14',
    category: 'orcad',
    shortcut: 'Alt + 拖动',
    command: 'Move Without Wires',
    title: '断开连线单独移动器件',
    detail: '默认拖动器件会拉着导线一起变形；按住 Alt 再拖动可将器件从当前连线上干净剥离。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-15',
    category: 'orcad',
    shortcut: 'Ctrl + N / Ctrl + B',
    command: 'Next / Previous Part in Package',
    title: '多 Part 符号子模块切换',
    detail: '在符号库编辑器中绘制 Heterogeneous 多 Part 芯片（如 FPGA）时，快速在 Part A/B/C/D... 间前后切换。',
    group: '器件/属性操作',
  },
  {
    id: 'orcad-16',
    category: 'orcad',
    shortcut: 'Ctrl + F',
    command: 'Find (Parts / Nets / Flat Nets)',
    title: '跨页全局检索器件与网络',
    detail: '支持按位号（R102）、器件值（TLP4176G）或网络名（TB_PG）快速检索，勾选 Flat Nets 可列出某网络在全工程的所有落点。',
    group: '器件/属性操作',
  },

  // 层级/总线
  {
    id: 'orcad-17',
    category: 'orcad',
    shortcut: 'B',
    command: 'Place Bus',
    title: '放置总线粗线',
    detail: '将一组地址/数据/SPI 信号汇聚为单条粗总线；总线本身必须加 Net Alias（如 DATA[15..0]）方具语义。',
    group: '层级/总线',
  },
  {
    id: 'orcad-18',
    category: 'orcad',
    shortcut: 'E',
    command: 'Place Bus Entry',
    title: '放置总线分支斜线',
    detail: '连接单根导线与 Bus 总线的 45° 斜线接口，配合 F4 键可一键批量排列 8/16/32 位总线分支。',
    group: '层级/总线',
  },
  {
    id: 'orcad-19',
    category: 'orcad',
    shortcut: '菜单: Place → Off-Page Connector',
    command: 'Place Off-Page Connector',
    title: '放置跨页连接符（Flat 设计）',
    detail: '在同一 Schematic Folder 的不同页面间传递信号（如 PAGE02 到 PAGE05），务必确保两边名称拼写完全一致。',
    group: '层级/总线',
  },
  {
    id: 'orcad-20',
    category: 'orcad',
    shortcut: '菜单: Place → Hierarchical Block / Port',
    command: 'Hierarchical Block & Port',
    title: '层级模块与端口互连',
    detail: '用于多通道完全复用设计（如 8 路采集卡），顶层画 Block、子页画 Port，配合 Allegro Room 实现一次布线多路复用。',
    group: '层级/总线',
  },

  // 检查与出网表
  {
    id: 'orcad-21',
    category: 'orcad',
    shortcut: 'Tools → Annotate',
    command: 'Annotate Design',
    title: '位号自动编号',
    detail: '首版设计选 Reset part references to "?" 再全排；已投板/已布板改版务必选 Incremental reference update 增量编号，严禁打乱老位号。',
    group: '检查与出网表',
  },
  {
    id: 'orcad-22',
    category: 'orcad',
    shortcut: 'Tools → Design Rules Check',
    command: 'Run Schematic DRC',
    title: '原理图电气规则检查',
    detail: '出网表前必跑：勾选单引脚网络、重复位号、重复引脚、未连接输入脚与电源冲突，力争 Zero Errors / Zero Warnings。',
    group: '检查与出网表',
  },
  {
    id: 'orcad-23',
    category: 'orcad',
    shortcut: 'Tools → Create Netlist',
    command: 'Create Allegro Netlist',
    title: '生成第一方网表（PCB Editor）',
    detail: '在 allegro 子目录输出 pstxnet.dat、pstxprt.dat、pstchip.dat 三件套；22.1/23.1 也可通过 PCB → Update Layout 一键同步。',
    group: '检查与出网表',
  },
  {
    id: 'orcad-24',
    category: 'orcad',
    shortcut: 'Tools → Bill of Materials',
    command: 'Export BOM',
    title: '导出生产级物料清单',
    detail: '按 Item\\tQuantity\\tReference\\tPart\\tPCB Footprint\\tMPN 格式模板导出 Excel 可直接打开的 BOM，并核对 DNP 空贴件标记。',
    group: '检查与出网表',
  },
];

export const ALLEGRO_CHEATS: CheatEntry[] = [
  // 视图/操作
  {
    id: 'allegro-1',
    category: 'allegro',
    shortcut: '滚轮按住拖动 / 中键',
    command: 'Pan / Zoom',
    title: '平移画布与缩放视图',
    detail: '向上/下滚动滚轮缩放，按住鼠标中键拖动画布平移；也可配合自定义 funckey 实现单手键盘流操作。',
    group: '视图/操作',
  },
  {
    id: 'allegro-2',
    category: 'allegro',
    shortcut: 'F9 / F10 / F11',
    command: 'Zoom Fit / Zoom In / Zoom Out',
    title: '全板居中与步进缩放',
    detail: 'F9 一键全板充满窗口（zoom fit），F10 放大，F11 缩小；迷失在超大板卡局部时按 F9 立刻找回整板视野。',
    group: '视图/操作',
  },
  {
    id: 'allegro-3',
    category: 'allegro',
    shortcut: 'Ctrl + D / F4',
    command: 'Show Element (show element)',
    title: '查看对象精确属性',
    detail: '点击器件、焊盘、走线或过孔，立即弹出完整坐标、所在层、网络名、线宽、总走线长度与封装名，排障高频第一指令。',
    group: '视图/操作',
  },
  {
    id: 'allegro-4',
    category: 'allegro',
    shortcut: 'Ctrl + H',
    command: 'Hilight / Dehilight',
    title: '高亮指定网络或器件',
    detail: '用鲜明颜色锁定目标电源或高速差分网络（如 +24V、TB_PG），配合右键 Assign Color 分色管理电源树。',
    group: '视图/操作',
  },
  {
    id: 'allegro-5',
    category: 'allegro',
    shortcut: 'Ctrl + Z / Ctrl + Y',
    command: 'Undo / Redo (oops)',
    title: '撤销与重做',
    detail: 'Allegro 默认撤销步数可直接在 User Preferences 中调大；在画线途中想退回上一个拐点可右键选 Oops。',
    group: '视图/操作',
  },
  {
    id: 'allegro-6',
    category: 'allegro',
    shortcut: '命令: color192',
    command: 'Color Dialog (Display → Color/Visibility)',
    title: '图层颜色与可见性总控',
    detail: '全局开关 Top/Bottom/内层走线、丝印、阻焊、钻孔、Place_Bound、DRC 标记及透明阴影模式（Shadow Mode）。',
    group: '视图/操作',
  },
  {
    id: 'allegro-7',
    category: 'allegro',
    shortcut: '命令: define grid',
    command: 'Setup → Grids',
    title: '切换布局与布线格点',
    detail: '布局常用 25mil / 10mil（或 0.5mm / 0.25mm），高密 BGA 布线切 1mil 或 2mil，可通过 env 绑定快捷键一键切换。',
    group: '视图/操作',
  },
  {
    id: 'allegro-8',
    category: 'allegro',
    shortcut: '命令: show measure',
    command: 'Display → Measure',
    title: '精确测量两点/两对象间距',
    detail: '测量焊盘边缘到边缘（Air Gap）实际净距，核验隔离带爬电距离、器件间安全间隙与板边留白。',
    group: '视图/操作',
  },

  // 布局交互
  {
    id: 'allegro-9',
    category: 'allegro',
    shortcut: 'M (funckey)',
    command: 'move',
    title: '移动器件/文字/元素',
    detail: '执行 move 后先在右侧 Find 面板勾选目标（如 Symbols 或 Text），移动中按自定义旋转键即可随手摆正角度。',
    group: '布局交互',
  },
  {
    id: 'allegro-10',
    category: 'allegro',
    shortcut: 'R (funckey)',
    command: 'iangle 90',
    title: '交互式顺/逆时针旋转 90°',
    detail: '在 env 文件中将 r 绑定为 iangle 90，抓取器件移动途中按 R 即可无停顿旋转，无需反复右键点 Rotate。',
    group: '布局交互',
  },
  {
    id: 'allegro-11',
    category: 'allegro',
    shortcut: 'F (funckey)',
    command: 'mirror',
    title: '镜像器件至板卡背面（Bottom）',
    detail: '将选中器件翻转到 Bottom 层（如 FPGA 背面去耦电容矩阵），可在 Move 过程中右键直接 Mirror。',
    group: '布局交互',
  },
  {
    id: 'allegro-12',
    category: 'allegro',
    shortcut: '菜单: Place → Manually',
    command: 'place manual',
    title: '手动/按页调出未摆放器件',
    detail: '配合 Advanced Settings 中的 Library 与 Page 过滤，或者直接与 OrCAD 联动 Cross-Probing 点选原理图即时抓出器件。',
    group: '布局交互',
  },
  {
    id: 'allegro-13',
    category: 'allegro',
    shortcut: '命令: fix / unfix',
    command: 'Edit → Property (Fixed)',
    title: '锁定与解锁关键定位器件',
    detail: '定位孔、接插件、面板 LED、按键与板框确定坐标后务必立即 Fix 锁定，防止后续误碰偏移造成结构干涉。',
    group: '布局交互',
  },
  {
    id: 'allegro-14',
    category: 'allegro',
    shortcut: '菜单: Setup → Application Mode → Placement Edit',
    command: 'Placement Edit Mode',
    title: '布局编辑与对齐模式',
    detail: '切换到 Placement Edit 模式后框选多个阻容器件，右键 Align Components 可一键左对齐、居中对齐与等距排布。',
    group: '布局交互',
  },

  // 布线/等长
  {
    id: 'allegro-15',
    category: 'allegro',
    shortcut: 'S / F3 (funckey)',
    command: 'add connect',
    title: '开始交互式布线',
    detail: 'Allegro 最核心布线指令；布线中双击左键打过孔换层，右键可切换线宽、开启推挤（Shove）或关闭推挤（Hug Only）。',
    group: '布线/等长',
  },
  {
    id: 'allegro-16',
    category: 'allegro',
    shortcut: 'E / Shift+S (funckey)',
    command: 'slide',
    title: '修线与推挤整理走线',
    detail: '拖拽已有线段自动平移并保持 45° 拐角与规则安全间距，配合 Bubble: Shove preferred 可顺滑腾出空间。',
    group: '布线/等长',
  },
  {
    id: 'allegro-17',
    category: 'allegro',
    shortcut: 'D (funckey)',
    command: 'delete',
    title: '删除线段、整根走线或过孔',
    detail: '配合 Find 面板选择 Clines（整条铜线）、Cline Segs（单段线）或 Vias（仅删过孔）实现精准拆线。',
    group: '布线/等长',
  },
  {
    id: 'allegro-18',
    category: 'allegro',
    shortcut: 'T (funckey)',
    command: 'delay tune',
    title: '蛇形绕线等长调节',
    detail: '针对 RMII、DDR 或 PCIe 等长组自动拉出圆弧/45° 蛇形线，底部实时进度条绿灯即表示落入 Match Group 误差窗口内。',
    group: '布线/等长',
  },
  {
    id: 'allegro-19',
    category: 'allegro',
    shortcut: '命令: phase_tune',
    command: 'Route → Phase Tune',
    title: '差分对组内相位补偿',
    detail: '在差分对拐弯或过孔不对称处就近打小凸包（Bump），把 P/N 组内相位误差精准压回 ±5mil 以内。',
    group: '布线/等长',
  },
  {
    id: 'allegro-20',
    category: 'allegro',
    shortcut: 'Space (funckey)',
    command: 'pop swap / toggle layer',
    title: '布线途中一键换层/完成',
    detail: '常在 env 中把空格键绑定为打孔换层或确认 Done，配合左手小键盘数字 1~6 快速直跳对应信号层。',
    group: '布线/等长',
  },
  {
    id: 'allegro-21',
    category: 'allegro',
    shortcut: '命令: spin / change',
    command: 'Edit → Change',
    title: '批量修改已有走线线宽/层/文字大小',
    detail: '在 Options 中勾选新 Line Width 或 Text Block，再点击或框选既有线段/丝印即可批量替换，无需拆掉重画。',
    group: '布线/等长',
  },

  // 铺铜/规则/光绘
  {
    id: 'allegro-22',
    category: 'allegro',
    shortcut: '命令: shape add',
    command: 'Shape → Polygon / Rectangular',
    title: '绘制动态铺铜区域',
    detail: '优先使用 Dynamic Copper（动态铜皮），在 Options 指定图层与网络（如 GND、+3V3），走线穿过时自动避让挖空。',
    group: '铺铜/规则/光绘',
  },
  {
    id: 'allegro-23',
    category: 'allegro',
    shortcut: '命令: shape void polygon',
    command: 'Shape → Manual Void/Cavity',
    title: '手动铜皮挖空（开窗）',
    detail: '用于高速差分隔直电容正下方参考层开窗、网络变压器下方隔离净空或晶振下方局部挖铜避让。',
    group: '铺铜/规则/光绘',
  },
  {
    id: 'allegro-24',
    category: 'allegro',
    shortcut: '命令: cmgr',
    command: 'Setup → Constraints → Constraint Manager',
    title: '打开约束管理器（CM）',
    detail: '统一配置 Electrical（差分/等长）、Physical（线宽/过孔）、Spacing（线距/隔离矩阵）与 Region 局部规则的中枢。',
    group: '铺铜/规则/光绘',
  },
  {
    id: 'allegro-25',
    category: 'allegro',
    shortcut: '命令: status',
    command: 'Display → Status',
    title: '设计终检状态看板',
    detail: '投板前必查“四零铁律”：Unplaced=0、Unrouted=0、DRC=0、Out of date shapes=0，并一键点击 Update to Smooth 更新铜皮。',
    group: '铺铜/规则/光绘',
  },
  {
    id: 'allegro-26',
    category: 'allegro',
    shortcut: '命令: artwork / ncdrill',
    command: 'Manufacture → Artwork / NC Drill',
    title: '光绘 Gerber 与数控钻孔输出',
    detail: '配置 RS-274X 2:5 精度光绘底片、生成 .art 铜皮/阻焊/丝印层与 .drl 钻孔文件，完成最终制板数据交付。',
    group: '铺铜/规则/光绘',
  },
];

export const ENV_TEMPLATE = `# ============================================================================
# Cadence Allegro PCB Editor 工业级效率配置模板 (放置于 %HOME%\\pcbenv\\env)
# 适用版本: SPB 17.4 / 22.1 / 23.1
# 说明: 修改后重启 Allegro 生效；避免在路径中出现中文或空格
# ============================================================================

source $TELENV

# ----------------------------------------------------------------------------
# 1. 库搜索路径配置 (优先搜索当前工程局部库，再回退到公司公共库)
# ----------------------------------------------------------------------------
set padpath = ./03_lib/padstack D:/Cadence_Lib/padstack $padpath
set psmpath = ./03_lib/footprint D:/Cadence_Lib/footprint $psmpath
set devpath = ./03_lib/devices D:/Cadence_Lib/devices $devpath
set steppath = ./03_lib/step3d D:/Cadence_Lib/step3d $steppath

# ----------------------------------------------------------------------------
# 2. 核心高频操作 funckey (单键免回车，全左手覆盖)
# ----------------------------------------------------------------------------
funckey f mirror                  # F: 器件镜像到背面 (Bottom)
funckey s add connect             # S: 开始交互式布线
funckey d delete                  # D: 删除线段/过孔/元素
funckey m move                    # M: 移动器件或丝印文字
funckey r iangle 90               # R: 移动/放置时原地旋转 90 度
funckey e slide                   # E: 修线与推挤走线 (Slide)
funckey t delay tune              # T: 蛇形等长绕线 (Delay Tune)
funckey q show element            # Q: 查看对象精确属性与线长
funckey g define grid             # G: 弹出格点设置对话框
funckey c color192                # C: 打开图层颜色可见性窗口
funckey x done                    # X: 结束当前命令 (替代右键 Done)
funckey z oops                    # Z: 布线退回上一拐点 / 撤销一步
funckey " " "pop bbdrill;pop swap;subclass -+"  # Space: 布线中一键打孔切层

# ----------------------------------------------------------------------------
# 3. 视图控制与快捷格点切换
# ----------------------------------------------------------------------------
funckey 1 "options active_subclass TOP"         # 1: 切到顶层 (TOP)
funckey 2 "options active_subclass GND"         # 2: 切到第 2 层
funckey 3 "options active_subclass IN1"         # 3: 切到第 3 层
funckey 4 "options active_subclass BOTTOM"      # 4: 切到底层 (BOTTOM)
funckey F2 zoom fit                             # F2: 全板居中显示
funckey F3 show measure                         # F3: 测量净距 (Air Gap)
funckey F4 hilight                              # F4: 高亮网络
funckey F5 dehilight                            # F5: 取消高亮
funckey F6 "grid toggle"                        # F6: 开关格点显示

# ----------------------------------------------------------------------------
# 4. 实用环境变量 (提升布线手感、滚轮缩放与自动保存防崩溃)
# ----------------------------------------------------------------------------
set no_dragpopup                  # 禁止右键轻微拖动弹出烦人菜单
set pcb_cursor = infinite         # 全屏十字光标，布局对齐极度舒适
set roampan                       # 按住鼠标中键平滑拖动画布
set buttonfactor = 1.5            # 优化鼠标滚轮缩放步进手感
set autosave                      # 开启后台定时自动保存
set autosave_time = 15            # 每 15 分钟自动备份一次 .sav
set autosave_dbcheck              # 自动保存前不中断工作流
set allegro_dynam_timing = on     # 开启布线实时等长动态标尺显示
set allegro_etch_length_on        # 实时显示当前走线总长度
set padstack_editor_use_legacy = no
set display_nohilitefont          # 高亮文字时保持清晰不发虚
`;

export const DRC_ERRORS: DrcErrorEntry[] = [
  {
    id: 'drc-1',
    code: 'ALG0036',
    source: 'OrCAD/Netlist',
    meaning: '无法从设备或符号属性中正常读取指定的 PCB Footprint 封装，或封装名包含非法字符/路径异常。',
    cause: '原理图某器件 PCB Footprint 属性留空、含有空格/中文/非法标点，或 Allegros 生成 pstchip.dat 时遇到器件引脚名与属性冲突。',
    fix: '在 OrCAD 中按 Ctrl+E 全局检查所有器件的 PCB Footprint 列，清除空格与特殊符号，补全缺失封装名后重新执行 Create Netlist 并查阅 netrev.lst。',
  },
  {
    id: 'drc-2',
    code: 'ALG0012',
    source: 'OrCAD/Netlist',
    meaning: '网表写入或打包失败，器件引脚数/属性定义在网表打包器（pstswp/pxl）中校验不通过。',
    cause: '常见于 Heterogeneous 多 Part 器件中某几个 Part 的 PCB Footprint、Value 或 Device 属性不一致，或工程输出目录被占用只读。',
    fix: '选中该多 Part 器件的全部子块（如 U1A~U1G），统一它们的 Value 与 PCB Footprint 属性，关闭占用 allegro 目录的外部窗口后重新导出网表。',
  },
  {
    id: 'drc-3',
    code: 'ORCAP-1608',
    source: 'OrCAD/Netlist',
    meaning: '原理图网表/DRC 报告存在不合法的引脚编号、重号引脚或封装属性缺失警告。',
    cause: '多 Part 建库时两个子块误写了相同的 Pin Number（如两个 A1），或位号仍保留未编号的 “?”（例如 R?、U?）。',
    fix: '先运行 Tools → Annotate 消除所有 “?” 位号，再打开报错器件的 View → Package → Edit Pins 排序查找重复引脚号，修正并 Update Cache。',
  },
  {
    id: 'drc-4',
    code: 'Footprint not found',
    source: 'OrCAD/Netlist',
    meaning: 'Allegro 导入网表时，在所有 psmpath 搜索路径中都找不到对应名称的 .psm 二进制封装文件。',
    cause: '1) 封装名拼写与 .psm 文件名不一致；2) 只画了 .dra 忘记编译生成 .psm；3) Setup → User Preferences 中未将项目库目录加入 psmpath。',
    fix: '打开对应 .dra 执行 File → Create Symbol 生成 .psm，并在 User Preferences → Paths → Library 将封装目录加入 psmpath 与 padpath，重启后重新导网表。',
  },
  {
    id: 'drc-5',
    code: 'Pin count mismatch',
    source: 'OrCAD/Netlist',
    meaning: '原理图符号的引脚数量或引脚编号与 Allegro 物理封装（.psm）焊盘编号无法一一对应。',
    cause: '例如原理图三极管脚号是 E/B/C 而封装焊盘号是 1/2/3；或者 QFN 芯片封装画了底部第 25 号散热焊盘（EPAD），但原理图符号漏画了第 25 脚。',
    fix: '严格统一原理图 Pin Number 与封装 Pad Number（强烈建议全部采用纯数字或 BGA 坐标如 A1）；若封装带散热焊盘 EPAD，在原理图符号中补加对应引脚并显式接地。',
  },
  {
    id: 'drc-6',
    code: 'L-L',
    source: 'Allegro DRC',
    meaning: 'Line to Line 间距违规：同一层中两根不同网络的铜线边缘净距小于 Spacing 规则下限。',
    cause: '绕线过密、手动关掉推挤（Bubble Off）强行拉线，或把两条普通线误拉进高压 Class-to-Class 间距约束区域。',
    fix: '使用 Slide（E 键）配合 Shove 推挤拉开走线间距，或核查 Constraint Manager 中对应网络所属 Net Class 规则是否合理。',
  },
  {
    id: 'drc-7',
    code: 'L-P',
    source: 'Allegro DRC',
    meaning: 'Line to Pin 间距违规：走线与相邻不同网络器件焊盘之间的空气间隙不足。',
    cause: '在密脚 QFP/BGA 焊盘间隙穿线时线宽过粗，或未给高密芯片设置独立的 Region 区域约束规则。',
    fix: '在芯片区域建立 Region 适当收窄局部线宽/线距（如 4/4mil，须在板厂能力内），或将走线绕开密集焊盘改走内层。',
  },
  {
    id: 'drc-8',
    code: 'P-P',
    source: 'Allegro DRC',
    meaning: 'Pin to Pin 间距违规：两个不同网络的焊盘边缘距离小于当前 Spacing 间距规则。',
    cause: '1) 两个器件摆放过近导致焊盘几乎贴在一起；2) 0.4mm/0.5mm 密脚芯片本身引脚间距小于全局默认 6mil 间距规则；3) 焊盘尺寸做大了。',
    fix: '先用 Show Measure 实测焊盘净距：若属封装本身密脚特性，为该器件建 Region 或适度优化 IPC 焊盘宽度；若属布局过挤则移开相邻器件。',
  },
  {
    id: 'drc-9',
    code: 'S-S',
    source: 'Allegro DRC',
    meaning: 'Shape to Shape 间距违规：同一层中两块不同网络的铺铜铜皮边缘间距小于规则设定值。',
    cause: '静态铜皮（Static Shape）手动绘制时靠得太近，或高压网络铜皮与普通地铜皮之间未满足 Class-to-Class 间距要求。',
    fix: '尽量将铺铜改为 Dynamic Copper（动态铜皮）并执行 Update to Smooth，或手动编辑静态铜皮边界（Edit Boundary）拉开安全间隙。',
  },
  {
    id: 'drc-10',
    code: 'T-T',
    source: 'Allegro DRC',
    meaning: 'Through Pin to Through Pin / Test Via 间距违规（亦常见于通孔/盲埋孔间距违规）。',
    cause: '两个不同网络的直插通孔焊盘或过孔孔壁/焊环距离过近，压合钻孔时存在孔间微裂（CAF）或桥连短路风险。',
    fix: '拉开两个过孔/通孔的中心距，确保不同网络钻孔孔壁净距满足板厂最小工艺要求（常规建议 ≥ 8~10mil，高压网络按安规加倍）。',
  },
  {
    id: 'drc-11',
    code: 'Package-to-Package',
    source: 'Allegro DRC',
    meaning: '器件封装装配边界碰撞（Place_Bound_Top/Bottom 重叠），存在真实焊接或结构干涉风险。',
    cause: '两个器件摆得太近导致 Place_Bound 外框交叉，或高大电解电容/散热器与旁边接插件发生 3D 高度重叠。',
    fix: '在 3D Canvas 中直观核验实体间隙，微调布局移开碰撞器件；如仅是某些辅助贴片件 Place_Bound 画得过于保守，需核对数据手册后规范修正封装边界。',
  },
  {
    id: 'drc-12',
    code: 'Unconnected Pin',
    source: 'Allegro DRC',
    meaning: '原理图要求相连的某个器件焊盘尚未有走线、铜皮或过孔连上（仍存在 Ratsnest 飞线）。',
    cause: '布线遗漏、走线端点偏离焊盘中心未真正吸附（仅视觉挨着），或动态铺铜被其他走线完全截断形成孤岛未能连到该焊盘。',
    fix: '在 Display → Status 点击 Unrouted nets 定位清单，放大焊盘重新吸附布通；若是铺铜未连上，则通过打地过孔换层借道打通回流。',
  },
  {
    id: 'drc-13',
    code: 'Acid Trap',
    source: 'Allegro DRC',
    meaning: '锐角酸槽告警：铜线拐角或走线进出焊盘形成小于 90° 的尖锐夹角。',
    cause: '布线时开启了任意角度或从焊盘角落斜着折返拉线，PCB 蚀刻过程中药水容易滞留在尖角处造成过蚀断线（高可靠性工业板严禁）。',
    fix: '用 Slide 或拆线重连将锐角改为标准 135° 钝角（45° 折线）或 T 型 90° 正交进出焊盘中心，并在 DFM 规则中开启 Acid Trap 检查。',
  },
  {
    id: 'drc-14',
    code: 'Diff Pair Phase',
    source: 'Allegro DRC',
    meaning: '差分对动态/静态相位超差：差分对 P 线与 N 线的长度差超过了 CM 设定的 Static/Dynamic Phase Tolerance。',
    cause: '差分对连续向同一方向多次拐弯造成外圈长、内圈短，或器件焊盘/隔直电容引脚扇出不对称。',
    fix: '使用 Route → Phase Tune 命令在产生长度差的不对称拐点附近就地打小凸包补偿，切忌拖到线尾才做大面积补偿。',
  },
  {
    id: 'drc-15',
    code: 'Diff Pair Uncoupled',
    source: 'Allegro DRC',
    meaning: '差分对解耦长度超标：P 线与 N 线分开行走（间距大于 Primary Gap + Tolerance）的累计长度超过 Max Uncoupled Length 限制。',
    cause: '绕过过孔、连接器引脚或焊盘时两根线分得过宽，或手动单根修线时不小心扯开了差分对间距。',
    fix: '在约束管理器确认 Gather Control 设好，使用 Slide 紧耦合归拢两根走线，缩短焊盘扇出段的分离长度。',
  },
  {
    id: 'drc-16',
    code: 'Min Line Width',
    source: 'Allegro DRC',
    meaning: '走线宽度低于 Physical Constraint Set 中该网络允许的最小线宽。',
    cause: '电源网络设置了 25mil 最小线宽，但在靠近 IC 细引脚处用 8mil 走线直接连接却未允许 Neck Mode（颈缩模式），或误用默认细线画了功率网。',
    fix: '普通段一律加粗至达标线宽或改用铺铜；确需进密脚焊盘的短引出段，在 CM Physical 中合理配置 Min Neck Width 与 Max Neck Length。',
  },
  {
    id: 'drc-17',
    code: 'Solder Mask Sliver',
    source: 'Allegro DRC',
    meaning: '阻焊绿油桥过窄告警：两个相邻阻焊开窗之间残留的绿油条宽度低于板厂工艺极限（通常 3~4mil）。',
    cause: '密脚 QFP/TSSOP 焊盘阻焊单边扩张设得过大（如设了 4mil），导致引脚间绿油剥落，波峰/回流焊时极易连锡短路。',
    fix: '在 Padstack Editor 中将密脚封装的 Solder Mask 单边扩张收紧至 2mil（0.05mm），核实相邻焊盘绿油桥宽度 ≥ 3.5~4mil（0.09~0.10mm）。',
  },
  {
    id: 'drc-18',
    code: 'Dynamic Shape Out of Date',
    source: 'Allegro DRC',
    meaning: '存在尚未重新灌铜刷新的过期动态铜皮，当前显示铜皮与最新走线/过孔可能冲突。',
    cause: '为了提升大板布线流畅度临时将动态铜皮模式设为 Disabled 或 Rough，改完走线后忘记统一刷新。',
    fix: '打开 Display → Status，点击 Update to Smooth 一键刷新全部动态铜皮，确认 Out of date shapes 归零后再检查 DRC 并出光绘。',
  },
];
