import type { LessonDeepDive } from '../types';
import { FOUNDATION_DEEP_DIVES } from './foundationLessons';
import { ATE_DIGITAL_DEEP_DIVES } from './ateDigitalTopics';

/**
 * Structured engineering deep-dive supplements for Stages 1..6 (and Stage 0 cross-links).
 * Gives every single lesson sharp "why it works / what fails / how it shows up on a real board / bench check"
 * depth, plus direct jumps into matching unit circuits and integrated multi-module schematics.
 */
export const LESSON_DEEP_DIVES: Record<string, LessonDeepDive> = {
  ...FOUNDATION_DEEP_DIVES,
  's0-1': {
    coreMechanism: '无源器件（R/C/L/磁珠）与二极管构成了原理图的全部骨架与安全网：电阻管电位与阻尼，电容管频域分流与隔直，电感管能量平滑，磁珠管高频耗散，二极管管单向导通与瞬态钳位。',
    keyQuestions: [
      { q: '为什么并上 0.1 µF 后尖峰可能几乎没变？', a: '相同封装和安装方式的器件，寄生电感可能相近。查看偏压下的有效容量、ESR、ESL 与回流过孔，对照目标阻抗检查混值并联的反谐振峰。固定探头和负载，断电后只改一项再复测。' },
      { q: '看到一颗 0Ω 电阻觉得多此一举，能直接画根导线代替吗？', a: '不能随意删！首板调试时它用来切断电源与后级负载定位短路；模数混合板里它用来在原理图上明确单点接地位置，防止网表把 PGND/AGND 混成一片。' },
    ],
    inRealBoard: '打开 01_POWER 电源页和 02_MCU_CORE 主控页，优先把电阻按“上下拉 / 分压 / 串阻 / 0Ω”四类归档，识图速度立刻提升数倍。',
    benchChecklist: ['断电并确认放电，再与好板对比阻值', '在图上圈出并联支路，解释异常读数', '二极管档可筛查低阻，不能验证 TVS 的额定钳位能力'],
    relatedCircuitIds: ['pi-lc-filter', 'esd-tvs-protect'],
    relatedCompositeId: 'comp-power-tree-24v',
  },
  's0-2': {
    coreMechanism: '电子开关的本质是让器件只在“充分导通（MOSFET 欧姆区低阻压降 / BJT 深饱和）”与“完全截止（零电流）”两个极低功耗状态间高速切换，尽量避免停留在高 Vds·Id 过渡耗散区。',
    keyQuestions: [
      { q: '为什么高边 PMOS 用在防反接时是 D 进 S 出，做普通开关时却是 S 进 D 出？', a: '区别全在体二极管朝向（D→S）：防反接需要反接时体二极管反偏阻断；普通开关需要关断时体二极管反偏阻断，两者正好相反。' },
      { q: '三极管和 MOSFET 都能驱动继电器，怎么选？', a: '小电流低成本且不怕微弱静态驱动电流可用三极管（务必过驱动饱和）；大电流、低发热或需极低静态驱动电流首选逻辑电平 MOSFET。' },
    ],
    inRealBoard: '在工业板和便携板上，高边 PMOS 几乎总是搭配一颗前级小管构成双管反相电平转换，甚至并联电容变成缓启动或路径管理。',
    benchChecklist: ['导通态测 Vds（MOSFET 欧姆区低阻压降）或 Vce（BJT 深饱和）确认驱动充分', '关断感性负载用示波器抓漏极反峰', '验证 MCU 复位悬空期负载不误动作'],
    relatedCircuitIds: ['nmos-lowside', 'pmos-reverse', 'pmos-highside-softstart', 'relay-snubber-photomos'],
    relatedCompositeId: 'comp-halfbridge-ocp-drive',
  },
  's0-3': {
    coreMechanism: '电源树设计的核心是“效率与噪声的分层治理解耦”：前级开关电源（Buck/Boost）解决高压差大电流效率，后级 LDO/π 滤波解决模拟与时钟的低噪纯净度，PG→EN 链解决上电先后秩序。',
    keyQuestions: [
      { q: '为什么 Buck 输出电压已经正常，后级 LDO 却完全没输出？', a: '在多级合图里优先查 PG→EN 联锁链：Buck 的 PG 是开漏脚，漏贴上拉电阻、RC 延时电容短路或 EN 门槛未达标都会把后级锁死。' },
      { q: '为什么自举电容必须接在 BST 和 SW 之间，绝不能接地？', a: '它需要随 SW 节点一起浮升到高于输入母线的电位来推开内部高边 NMOS；接地后上管无法建立足够正向栅源压差，极易卡在线性区烧毁。' },
    ],
    inRealBoard: '真实板卡 01_POWER 通常把防雷 TVS、PMOS 防反接、UVLO 分压、Buck、PG→EN 延时、LDO、0Ω 断开点与磁珠滤波串在一页里。',
    benchChecklist: ['先拆 0Ω 跳线空载逐级核对电压与 FB 基准', '示波器查 SW 方波规整度与过冲', '多通道抓各轨上电先后单调性'],
    relatedCircuitIds: ['buck-basic', 'ldo-basic', 'boost-basic', 'power-sequencing'],
    relatedCompositeId: 'comp-power-tree-24v',
  },
  's0-4': {
    coreMechanism: 'MCU 最小系统解决四大独立前提：供电与内部核压稳定（VDD/VDDA/VCAP）、电源站稳后干净释放复位（NRST）、启动介质明确锁存（BOOT0）以及精准时钟起振（HSE/LSE）。缺一即表现为“下载器连不上”。',
    keyQuestions: [
      { q: '不用 ADC 时能不能把 VDDA 悬空省颗磁珠？', a: '绝对不行！多数 MCU 的内部复位监控（POR/PDR）和主锁相环（PLL）挂在 VDDA 域，悬空会让芯片永久卡在复位态。' },
      { q: '为什么拿示波器探头一碰晶振，原本正常的单片机反而死机了？', a: '1X 探头输入电容过大，并联到晶振脚上直接破坏起振相位与增益条件把晶振压停振；测晶振必须拨到 10X 档并优先测驱动较强的 OSC_OUT。' },
    ],
    inRealBoard: '看 MCU 原理图先按“供电与 VCAP → 复位与 BOOT0 → 晶振 → SWD”四块圈出，不要被四周密密麻麻的普通 GPIO 标号吓住。',
    benchChecklist: ['核对所有 VDD/VDDA 均已到电且 VCAP 未误接电源', '核对 NRST 默认高、按下变低且 BOOT0 为低', '10X 探头确认晶振起振、SWD 座 VTref 与 GND 导通'],
    relatedCircuitIds: ['mcu-reset-xtal', 'key-rc-debounce', 'spi-flash-jtag'],
    relatedCompositeId: 'comp-mcu-usbc-powerpath',
  },
  's0-5': {
    coreMechanism: '通信接口外围电路的全部意义在于解决四件事：电气驱动体制（推挽 vs 开漏 vs 差分）、传输线反射（串阻/终端电阻）、跨电压域防倒灌（显式 DIR + I_off）以及跨地电位与静电防护（隔离/TVS）。',
    keyQuestions: [
      { q: '为什么 UART 要交叉（TX↔RX），而 I2C 和 SPI 却要同名直连？', a: 'UART 的 TX/RX 是相对于自身角色的“发/收”；I2C 是双向共享总线，SPI 的 MOSI/MISO 名称里已经写死了主从方向（Master Out / Slave In），所以直接同名相连。' },
      { q: '为什么两台相隔几十米的工业设备用 RS485 直连，偶尔一插线就烧芯片？', a: '远端地电位差叠加雷击感应会超出收发器共模耐压；必须用隔离电源 + 数字隔离器/隔离收发器切断直连地，并在端口加专用非对称 TVS。' },
    ],
    inRealBoard: '遇到对外接口一定养成条件反射查三件套：防倒灌/隔离、终端/上拉电阻、贴边低容 ESD/TVS。',
    benchChecklist: ['I2C 空闲确认双线均高且无总线死锁', 'RS485 空闲测 A-B 呈正差压、CAN 断电测双端并联电阻', '断电单侧测试验证无跨板倒灌电压'],
    relatedCircuitIds: ['i2c-pullup', 'usbc-cc', 'level-shift-dir-ioff', 'rs485-isolated', 'digital-isolator-spi'],
    relatedCompositeId: 'comp-isolated-comm-ch',
  },
  's0-6': {
    coreMechanism: '工程识图不是死记硬背，而是“官方 Datasheet/EVM 逐脚校验 + 整板分层切块”：先用接插件、隔离带与大芯片搭骨架，跳过成排去耦噪点，最后专抓跨模块胶水线。',
    keyQuestions: [
      { q: 'Absolute Maximum Ratings 和 Recommended Operating Conditions 差在哪？', a: '前者是“一旦触碰就可能永久损坏”的破坏红线；后者才是保证手册所有电气指标成立的正常工作区。设计必须基于后者并再留余量。' },
      { q: '为什么官方 EVM 评估板原理图比网上的个人开源图靠谱得多？', a: 'EVM 经过原厂应用工程师完整温漂、纹波、瞬态与 EMC 实测验证，BOM 精确到电容材质与电感型号，是最权威的抄图基准。' },
    ],
    inRealBoard: '读完本节强烈建议立刻切到左侧「进阶整图与设计」板块，开启「盲看练眼力」用五步拆图法亲手练习 12 套真实工程整图！',
    benchChecklist: ['逐脚核对 NC / DNC / EPAD 归属', '确认封装俯视图与仰视图未镜像', '核对所有未用配置脚均已明确上拉或下拉'],
    relatedCompositeId: 'comp-power-tree-24v',
  },
  's1-1': {
    coreMechanism: 'Cadence 通过严格解耦的源码/编译产物契约实现多人协作：.olb/.dsn 是原理图源码，pst*.dat 是网表接口，.dra/.pad 是封装源码，.psm 是二进制封装产物，.brd 是 PCB 装配结果。',
    keyQuestions: [
      { q: '为什么绝对不能只备份 .psm 而删掉 .dra？', a: '.psm 相当于编译后的可执行文件，无法直接修改焊盘或丝印；丢了 .dra 就丧失了封装可维护性。' },
      { q: '为什么路径里有中文或空格经常在导网表或出光绘时报错？', a: 'Allegro 底层继承自 Unix 脚本体系，空格会被拆分成多参数、中文编码易导致底层解析器截断路径。' },
    ],
    inRealBoard: '项目建库第一天就把 HOME、库路径和工程目录固定为纯英文下划线规范，能规避后续 80% 的工具链诡异报错。',
    benchChecklist: ['确认 .opj 与 .dsn 成对存在', '核对全路径无中文/空格/全角括号', '团队统一 SPB 大版本号'],
  },
  's1-2': {
    coreMechanism: '多 Part（Heterogeneous）拆分把上百脚芯片按“电源、时钟、高速总线、普通 IO”拆进不同原理图页，既让每页保持模块清晰，又靠相同 Part Reference 在导网表时合并回同一颗物理封装。',
    keyQuestions: [
      { q: '什么时候该用 Heterogeneous，什么时候用 Homogeneous？', a: '四运放、四与非门这类完全对称的单元用 Homogeneous；MCU/FPGA/大电源芯片各组引脚功能迥异，必须用 Heterogeneous。' },
      { q: '为什么强烈反对把芯片电源引脚设为“隐藏（Invisible）”？', a: '隐藏引脚会按名字偷偷连入全局同名网络，在多电源域或隔离地设计里极易造成难以肉眼发现的误短接！' },
    ],
    inRealBoard: '建库时顺手填齐 PCB Footprint、Value、Manufacturer 与 MPN，后期出 BOM 与自动审图零返工。',
    benchChecklist: ['用表格模式核对无重复 Pin Number', '确认所有电源/地脚显式可见', '核对 PCB Footprint 与 .psm 文件名严格一致且无空格'],
  },
  's1-3': {
    coreMechanism: '层级原理图与跨页连接器把复杂整板切分为独立功能页：Net Alias 只在当前页生效，Off-Page Connector 负责平铺多页互联，Hierarchical Port 负责跨层级父子页通信，电源符号全局连通。',
    keyQuestions: [
      { q: '为什么“两个页面画了同一个 Net Alias 名字”导网表后却是断路的？', a: 'Net Alias 默认作用域仅限本页！跨页互联必须放 Off-Page Connector（或升级为 Hierarchical Port），这是新手最高频单端死网来源。' },
      { q: '如何用命名一眼看出隔离地与方向？', a: '隔离侧统一加 _ISO 后缀（GND_ISO / VCC3V3_ISO），通信线标明发收方向（MCU_TX_TO_PHY_RX），低有效信号统一加 _N 或 _L。' },
    ],
    inRealBoard: '看懂 01_POWER → 02_MCU_CORE → 03_ATE_PORT 的跨页跳接，全靠 Off-Page 名称前缀一眼追溯信号来龙去脉。',
    benchChecklist: ['用平台网表审计器 R02 检查单引脚死网', '先核对两组地网的引脚归属，再用 R13 查跨接。若已误合为同一地网，R13 可能显示不适用', '低有效信号命名全工程风格一致'],
    relatedCompositeId: 'comp-isolated-comm-ch',
  },
  's1-4': {
    coreMechanism: 'Annotate → DRC → BOM → Create Netlist 是原理图冻结进入 PCB 的最后门禁：网表三件套（pstchip/pstxprt/pstxnet）精确记录了“有什么器件原语、装在哪个位号封装、哪几个引脚连在同一网络”。',
    keyQuestions: [
      { q: 'OrCAD 自带 DRC 全绿就代表电路一定不会烧板吗？', a: '绝不是！OrCAD DRC 只查引脚类型冲突与明显断连，查不出“自举电容误接地”“分压电阻填反”“电容耐压不够”等工程逻辑错——所以必须配合本平台的 14 规则物理网表审图器复查！' },
      { q: '为什么每次冻结原理图前都要输出一份 WCCA 关键容差表？', a: '只看 Datasheet 典型值样机能亮，量产却会因初始容差 + TCR 温漂 + 老化叠加集中失效；冻结前必须用 Min/Max 锁死分压、UVLO、电平兼容与光耦 CTR。' },
    ],
    seniorInsight: '把公司或个人踩过的每一次原理图坑固化成自动化网表规则或评审 Checklist，是从“靠记忆防错”升级到“靠体系防错”的核心标志。',
    relatedSeniorTopicId: 'sr-wcca-reliability',
    inRealBoard: '每次改版重新导网表前，先导出旧版网表与新版跑一次「Rev A/B 网表 Diff」，防止手抖误删老电路。',
    benchChecklist: ['零未编号问号器件（R? / U?）', '导网表后必看 netrev.lst 确认 0 errors / 0 warnings', '在平台自动化工坊跑一遍 14 规则审查'],
  },
  's2-1': {
    coreMechanism: '焊盘栈（Padstack）定义了单根引脚在 PCB 每一层（表层铜、阻焊开窗、钢网开孔、钻孔、内层正负片热焊盘/反焊盘）的精确几何尺寸，是决定 SMT 焊接良率与内层电气安全的基础。',
    keyQuestions: [
      { q: '为什么贴片焊盘的阻焊开窗（Soldermask）要比铜焊盘略大一圈，而钢网（Pastemask）通常 1:1 或略缩？', a: '阻焊略大是为了防止绿油印刷对位偏差盖住焊盘导致虚焊；钢网略缩（尤其密脚 IC 与大散热盘）是为了防止锡膏过多引发连锡桥接或芯片浮高。' },
      { q: '内层反焊盘（Anti-Pad）和热焊盘（Thermal Relief）起什么作用？', a: 'Anti-Pad 在负片层挖出隔离间隙防止过孔短接平面；Thermal Relief 通过细辐条连接大铜皮，避免手工焊接或回流焊时散热太快造成立碑/冷焊。' },
    ],
    inRealBoard: '严格区分通孔焊盘的钻孔孔径（Drill）与焊环（Annular Ring）余量，防止钻偏破环。',
    benchChecklist: ['表贴焊盘含 Begin Layer + Soldermask_Top + Pastemask_Top', '大散热 EPAD 钢网分窗防虚焊', '确认焊盘单位与精度统一为 mm'],
  },
  's2-2': {
    coreMechanism: '封装的本质是器件物理引脚在 PCB 上的精确镜像映射（始终从 Top View 俯视绘制），同时必须核对机械外框、公差与引脚 1 方向定义。',
    keyQuestions: [
      { q: 'BGA 和密脚 QFN 封装最容易翻车的细节是什么？', a: '一是混淆 NSMD（阻焊定义外）与 SMD 焊盘，二是漏画底部中心散热焊盘及散热过孔阵，三是行/列字母编号跳过规则看错（如跳 I/O/Q/S/X/Z）。' },
      { q: '大功率 QFN 底部 EPAD 钢网为什么必须做成“田字/九宫格”分窗？', a: '如果整块 100% 开窗涂满锡膏，回流焊时挥发气体排不出会产生大气泡空洞（热阻暴涨），过量熔锡还会把芯片顶浮导致四周信号引脚全部虚焊！通常控在 50%~70% 覆锡率。' },
    ],
    seniorInsight: '对高速 BGA（≥ 5Gbps）还要协同板厂确认盘中孔（VIPPO）塞树脂电镀工艺与过孔 Anti-Pad 反焊盘尺寸，避免封装扇出变成第一道反射墙。',
    relatedSeniorTopicId: 'sr-pdn-thermal',
    inRealBoard: '封装完成后 1:1 打印在 A4 纸上，把真实器件摆上去肉眼对照引脚重合度，是最便宜最稳妥的防报废绝招。',
    benchChecklist: ['严格按 Top View 核对 1 脚位置', '核对二极管阴极/电容正极极性丝印', 'BGA/QFN 散热盘添加盖油过孔'],
  },
  's2-3': {
    coreMechanism: '不同几何图层服务于不同下游环节：Place_Bound 给 Allegro 做器件碰撞 DRC 与 3D 高度模型，Assembly 给产线人工/AOI 核对装配，Silkscreen 印在板面上供调试维修认位号与 1 脚。',
    keyQuestions: [
      { q: '为什么丝印（Silkscreen）绝不能压在裸露焊盘上？', a: '白油丝印绝缘且影响润湿，压上焊盘会导致虚焊或被板厂自动削掉，最终把 1 脚圆点和极性横杠切得一干二净。' },
      { q: '怎么设计丝印才能让未来修板与 SMT 产线效率翻倍？', a: '所有同方向器件位号统一朝向（读图不歪头），极性标记（二极管阴极、电容正极、IC 1 脚）必须在器件**焊上之后**依然露在封装外缘清晰可见，并给关键电源轨与测试点印上网络名。' },
    ],
    seniorInsight: '量产级封装库必须包含准确的 3D STEP 模型与高度边界，防止铝电解电容或散热片在装壳时撞上结构件或相邻子卡。',
    inRealBoard: '丝印 1 脚圆点与位号方向统一朝向，在器件焊上后依然清晰可见，修板效率翻倍。',
    benchChecklist: ['Place_Bound_Top 设置准确最大高度', 'Silkscreen 距焊盘保留安全间隙且不压孔', '原点统一放在器件几何中心（方便 SMT 贴片吸嘴抓取）'],
  },
  's2-4': {
    coreMechanism: 'Allegro 导入网表时严格按照 psmpath 与 padpath 列表从上到下搜索首个匹配的 .psm 与 .pad 文件；找不到或版本过旧就会抛出著名的 ALG0036 等报错。',
    keyQuestions: [
      { q: '明明文件夹里有 .dra，为什么导网表依然报找不到封装？', a: '因为你只保存了 .dra 源码却没生成/编译出 .psm，或者 psmpath 没指向该目录，或者封装名里藏着多余空格/大小写拼写差异。' },
      { q: '为什么大厂严禁把 `Device` 与 `MPN` 混用、且强调公司 CIS 中心库？', a: '同一阻值 0603 电阻可能存在 5% 厚膜与 0.1% 薄膜、50V 与 150V 两种完全不同的可靠等级；用 CIS 数据库绑定唯一料号编码才能防止采购买错替代料引发量产事故。' },
    ],
    seniorInsight: '在多人协作团队中，每次修改公共封装库都必须走评审与版本冻结，禁止在旧项目改版时静默覆盖老封装导致返工。',
    inRealBoard: '把项目专用库路径排在公司公共库之前，防止改了公共库误伤老项目。',
    benchChecklist: ['确认每个 .dra 旁都有最新同名 .psm', '核对 User Preferences → Paths 顺序', '先运行 OrCAD Tcl 封装清洗脚本去空格'],
  },
  's3-1': {
    coreMechanism: '叠层规划的核心是“让每一层高速信号和电源都紧贴完整低阻抗参考平面”，利用电磁场紧耦合把回流电流约束在走线正下方，从而控制特征阻抗、大幅压低串扰与空间辐射。',
    keyQuestions: [
      { q: '为什么 4 层板通常推荐 SIG-GND-PWR-SIG，而不是 SIG-PWR-SIG-GND？', a: '前者让顶层主力高速信号紧贴完整 GND 平面，且中间 GND/PWR 间距近可形成天然板间去耦电容，同时整体铜厚对称不易压板翘曲。' },
      { q: '什么时候必须把 4 层板升级到 6/8/10 层，并改用中低损高速板材？', a: '当高速通道（如 DDR3/4、PCIe、USB3）需要把走线夹在两个完整地平面之间的**带状线（Stripline）**抑制辐射、或需要极小 L1-L2 介质以压低 PDN 安装电感时升级层数；当 ≥ 5Gbps 长通道（> 5 inch）插损 `S21` 吃紧时再切换中损/低损板材。' },
    ],
    seniorInsight: '计算 5Gbps+ 阻抗时必须向板厂索要 **1GHz/10GHz 频点下的实测 `ε_r` 与 `Df`**，切勿拿 1MHz 低频默认值套算。',
    relatedSeniorTopicId: 'sr-highspeed-ddr-serdes',
    inRealBoard: '在 Cross-Section 中先按板厂真实压合介质厚度（如嘉立创 7628 / 3313 / 2116）录入参数，再计算 50Ω 单端与 90Ω/100Ω 差分线宽。',
    benchChecklist: ['高速信号层紧邻完整参考地', '叠层介质与铜厚上下对称防翘曲', '按目标板厂官方叠层核对阻抗线宽'],
  },
  's3-2': {
    coreMechanism: 'Constraint Manager（CM）把枯燥的手工肉眼目测转化为实时硬件 DRC 护栏：Physical 管线宽与过孔，Spacing 管不同网络类之间的安全间距（尤其高压爬电与板边），Region 允许在 BGA/连接器密集区局部放宽规则。',
    keyQuestions: [
      { q: '为什么高压隔离区不能只靠全局默认间距，必须建专用 Net Class 与 Spacing Set？', a: '全局默认间距很小（满足低压数字密度），如果不把 220V AC / 310V DC / 48V 等高压网单独编组并强制大间距，很容易在密集区意外走近导致拉弧击穿。' },
      { q: '设备要卖到 5000m 高原时，安规间距规则要怎么调整？', a: '高海拔空气稀薄导致击穿电压下降，**电气间隙（Clearance）**必须按标准乘以约 1.48 倍修正系数；而沿 PCB 表面的爬电距离（Creepage）不受气压影响，可通过开镂空槽延长。' },
    ],
    seniorInsight: '不要在最后关头才靠肉眼查高压间距——在 CM 里建好 `PRI_HV ↔ SEC_LV` 矩阵规则后，任何误闯隔离带的走线或铜皮都会立刻被 Allegro 亮红叉拦住。',
    relatedSeniorTopicId: 'sr-ems-surge-esd',
    inRealBoard: '先建好 Net Class（PWR / HV / DIFF / ISO / CLK），再开始拉第一根线，避免画完才发现大面积返工。',
    benchChecklist: ['设置高压网类爬电间距', 'BGA 扇出区建立独立 Region 约束', '开启实时 DRC 检查'],
  },
  's3-3': {
    coreMechanism: 'Electrical 约束管理高速信号的时序到达一致性与差分对称性：差分对要求紧耦合、等长等距且对称换层；并行总线（如 DDR/RGMII）要求相对等长组（Match Group）满足建立/保持时间窗口。',
    keyQuestions: [
      { q: '差分对内等长（Intra-pair）和组间等长（Inter-pair）哪个更严格？', a: '对内等长严格得多！P/N 两根线长度一旦失配，原本反相的差分信号会在接收端错位，差模能量直接转为共模 EMI 辐射并闭合眼图。' },
      { q: '为什么 DDR3/4 放弃了 T 型等长树，改为 Fly-by + Write Leveling？', a: '高频下 T 型分支会产生多重反射与大残桩；Fly-by 菊花链末端接 VTT 消除反射，各颗粒到达时间差改由控制器开机执行 **Write Leveling** 动态微调 DQS 延迟来对齐！' },
    ],
    seniorInsight: '差分对内等长必须在产生长度差的拐角/扇出位置**就近补偿**；如果拖到 150mm 后的终点才绕蛇形，中间全程都在疯狂辐射共模噪声。',
    relatedSeniorTopicId: 'sr-highspeed-ddr-serdes',
    inRealBoard: '蛇形绕线必须靠近产生长度差的位置（就近补偿），并保持足够的蛇形间距避免自耦合。',
    benchChecklist: ['正确定义差分对极性与阻抗目标', '启用静态/动态相位容差检查', '绕线处保持参考平面完整'],
  },
  's3-4': {
    coreMechanism: '业界常说“70% 布局，30% 布线”：布局直接锁死了热环路面积、信号流向是否交叉打结、模拟与数字的物理隔离以及发热器件的散热风道。',
    keyQuestions: [
      { q: '拿到 200 颗散落器件第一步该摆谁？', a: '严格按顺序：先定死结构件（定位孔、对外接插件、开关、指示灯）→ 再按功能流摆核心大芯片与电源模块 → 再利用 Cross-Probing 与 Room 围绕主芯片紧贴摆放去耦电容、晶振与热环路元件。' },
      { q: '为什么所有对外接插件（USB/RS485/网口/电源）尽量排在同一条板边？', a: '防止 ESD 静电（±8kV/30A）或共模干扰从左上角进来、横穿整块板子经过 MCU 脚下从右下角出去；同边布置让干扰“刚进门 5mm 就拐弯进大地”。' },
    ],
    seniorInsight: '布局同时还要画一张“热流图”：铝电解电容（每升 10°C 寿命减半）、精密基准与晶振必须避开 Buck/MOS 散热热流下游。',
    relatedSeniorTopicId: 'sr-pdn-thermal',
    inRealBoard: '开启 OrCAD 与 Allegro 交互布局（Cross-Probing），在原理图里框选一个子模块，PCB 上立刻同步高亮对应器件群。',
    benchChecklist: ['先固定接插件与机械限高区', '强电/开关电源远离高阻模拟前端与晶振', '发热大功率管分散布局并预留散热铜皮/过孔阵'],
    relatedCompositeId: 'comp-sensor-afe-chain',
  },
  's4-1': {
    coreMechanism: '高频信号本质上是沿着走线与正下方参考平面之间传播的电磁波：电流永远走“总电感（阻抗）最小”的路径而非“直流电阻最短”的路径，因此高频回流紧贴走线正下方返回源端。',
    keyQuestions: [
      { q: '为什么严禁高速信号线跨越参考平面的分割缝隙？', a: '一旦跨越分割缝，走线正下方的回流通道被切断，回流被迫绕远路寻找连接点，瞬间撑大巨大环形天线，造成特征阻抗突变、严重串扰与 EMI 辐射爆表！' },
      { q: '高速信号换层时为什么旁边必须紧打一颗接地过孔（伴随地孔）？', a: '信号从参考顶层地换到参考底层地时，回流电流同样需要切换参考平面；伴随地孔为回流提供最短竖直通道。' },
    ],
    seniorInsight: '判断一条线是不是高速线，永远看**上升时间 `t_r`**（`L > t_r / (6·t_pd)`）而不是时钟频率！1MHz 的陡峭边沿一样会产生严重反射与数百兆赫兹辐射。',
    relatedSeniorTopicId: 'sr-highspeed-ddr-serdes',
    inRealBoard: '3W 原则（相邻高速线中心距 ≥ 3 倍线宽）能把线间串扰能量大幅压低，尤其适用于时钟线与复位线。',
    benchChecklist: ['高速线绝不跨参考平面分割缝', '关键信号换层处紧贴伴随回流地孔', '发送端紧贴预留源端串联阻尼电阻'],
    relatedCircuitIds: ['highspeed-termination'],
    relatedCompositeId: 'comp-eth-rmii-qspi',
  },
  's4-2': {
    coreMechanism: '差分对靠两根等长紧耦合走线传输反相信号，外界共模干扰同时耦合到两线上并在接收端相减抵消；但一切优势都建立在 P/N 全程对称且下方参考平面连续的前提上。',
    keyQuestions: [
      { q: '差分线遇到大型连接器焊盘或网络变压器时，为什么要把正下方参考层挖空（Cutout）？', a: '大焊盘对参考平面的寄生电容远高于细走线，会制造局部低阻抗凹坑导致反射；适度挖空下方邻近层参考铜皮（让其参考更远一层）可把阻抗拉回平稳。' },
      { q: '≥ 5Gbps 差分线换层时，悬空的过孔残桩（Via Stub）会造成什么后果？', a: '未使用的通孔铜柱在 1/4 波长处形成串联短路陷波（S21 深 V 凹坑）严重闭合眼图；需优先换到靠近底层的走线层（自然缩短 Stub）或做**背钻（Backdrill）**。' },
    ],
    seniorInsight: '在 10Gbps+ 通道中还需防范 **玻纤编织效应（Fiber Weave Skew）**：优先采用平坦开纤布（如 1067/1078）或 10° 旋转走线。',
    relatedSeniorTopicId: 'sr-highspeed-ddr-serdes',
    inRealBoard: '差分线尽量少打孔，必须换层时 P/N 两孔严格对称且两侧各打一颗伴随地孔。',
    benchChecklist: ['核对 USB 90Ω / 以太网 100Ω 线宽线距', 'ESD 保护管直通摆放在差分线上无长残桩', '变压器/隔离器下方全层挖空净空'],
    relatedCircuitIds: ['ethernet-rmii-phy'],
    relatedCompositeId: 'comp-eth-rmii-qspi',
  },
  's4-3': {
    coreMechanism: '电源完整性（PI）的两大核心是“最小化高频开关热环路（降 EMI 与 SW 过冲）”和“为大电流与反馈采样提供低阻抗独立通路（降压降与串扰）”。',
    keyQuestions: [
      { q: 'Buck 电路里哪几颗器件的摆放优先级最高？', a: '输入陶瓷电容 CIN 排第一（死贴 VIN 与 PGND 压缩断续脉冲热环路），电感 L 与 SW 节点排第二（短粗紧凑不铺大铜皮防变辐射天线），输出电容 COUT 排第三，FB 反馈线排第四（远离电感下方，从 COUT 后端拉回）。' },
      { q: '为什么胡乱并联 10µF + 1µF + 0.1µF + 100pF 超低 ESR 陶瓷电容反而可能恶化电源纹波？', a: '大电容在高频已呈感性，与小电容的容性并联会形成高 Q 值**反谐振峰（Anti-Resonance）**，让该频点 PDN 阻抗暴涨！现代 PI 更推崇“适中 ESR 阻尼 Bulk + 多颗相同小封装 MLCC 并联”。' },
    ],
    seniorInsight: '四开关 Buck-Boost（`SYS-10`）有**左右两套**同等致命的高频热环路（`C_IN-Q1-Q2` 与 `C_OUT-Q3-Q4`），千万别只顾左环不管右环！',
    relatedSeniorTopicId: 'sr-pdn-thermal',
    inRealBoard: '对照 SYS-01 联合电源树，记住 PGND 与 AGND 绝不混走大电流，在大电容地端单点汇合。',
    benchChecklist: ['CIN 紧贴 Buck VIN/PGND', 'SW 节点面积紧凑且远离 FB/模拟线', 'FB 反馈与电流采样均从焊盘后端/内侧 Kelvin 拉出'],
    relatedCircuitIds: ['buck-basic', 'current-sense-highside'],
    relatedCompositeId: 'comp-usbpdbuckboost-wide',
  },
  's4-4': {
    coreMechanism: '模数混合与隔离设计的核心是“物理分区 + 清晰地域边界”：不要把数字地和模拟地随意切得支离破碎（反而逼着跨缝走线辐射），而是把模拟与数字器件分区摆放、各自回流互不踩脚；唯独跨安规高压隔离带才必须全层彻底断开。',
    keyQuestions: [
      { q: '什么时候该用“统一完整地 + 严格分区”，什么时候必须“彻底割地开槽”？', a: '板内共地系统的模数混合（ADC + MCU）优先完整地平面 + 严格分区布局；真正存在高压差或安规耐压要求的原副边隔离（如 ISO7741 / RS485 / AC-DC）必须全层彻底割地净空！' },
      { q: 'EMC 辐射 30~200MHz 超标，为什么往往不是板子本身在辐射？', a: '巴掌大的 PCB 远小于 `λ/4`，真正的高效天线是插在板子上的外部线缆（1 米线正好 75MHz）；仅需几微安共模电流流上线缆即可超 Class B 红线！必须用拔线法 + 电流钳 + 入口共模滤波定位。' },
    ],
    seniorInsight: '进暗室整改前，记住：MnZn 磁环压低频传导（< 30MHz），NiZn 磁环压高频辐射（30M~1GHz），量产认证务必留足 **≥ 6 dB** 余量！',
    relatedSeniorTopicId: 'sr-emc-debug-sop',
    inRealBoard: '高阻节点（如 TIA 跨阻放大器反相端、仪表放大器输入端）周围可绕设等电位保护环（Guard Ring）截走板面漏电流；离线市电 AC-DC 隔离参见 SYS-12 强电爬电规范。',
    benchChecklist: ['隔离带下方全层（含丝印与内层铜）彻底净空', '接口 TVS 紧贴插座入口先拦后进', 'EMC 滤波器输入与输出走线严禁平行贴近防“翻墙”'],
    relatedCircuitIds: ['emc-common-mode', 'tia-photodiode'],
    relatedCompositeId: 'comp-acdc-flyback-iso',
  },
  's5-1': {
    coreMechanism: '仿真不是为了替代真实焊板，而是在投板前低成本验证“环路会不会振荡、滤波截止频点对不对、最恶劣工况下器件瞬态电流/电压会不会爆表”。',
    keyQuestions: [
      { q: '哪三类电路最值得花 10 分钟先跑一遍 PSpice/LTspice？', a: '① 运放带容性负载或 TIA 跨阻放大（看 AC 波特图相位裕度防自激）；② PMOS 缓启动与浪涌限流（看瞬态电流峰值）；③ 滞回/窗比较器与有源滤波（验证翻转门槛与频响）。' },
      { q: '判断一个电源或运放闭环是否稳如泰山，Bode 图上哪两个指标是硬红线？', a: '增益跌到 0 dB 时的**相位裕度 `PM ≥ 45°`**（推荐 50°~65°，穿越斜率 ≈ −20 dB/dec），以及相位跌到 −180° 时的**增益裕度 `GM ≥ 10 dB`**。' },
    ],
    seniorInsight: '进阶玩法是在 LTspice 里开启蒙特卡洛仿真（`.step param run 1 500 1`），把电阻 TCR 温漂与老化总容差全部代入，提前跑出量产分布包络。',
    relatedSeniorTopicId: 'sr-bode-stability',
    inRealBoard: '记住给仿真元件加上真实寄生参数（电容 ESR、电感 DCR、运放真实模型），理想模型永远不会告诉你它会自激！',
    benchChecklist: ['瞬态仿真核对启动峰值与过冲', '交流扫描核对滤波器 -3dB 点与平坦度', '用真实器件 SPICE 模型验证运放稳定性'],
    relatedCompositeId: 'comp-precision-ccs-eload',
  },
  's5-2': {
    coreMechanism: '投板前终检遵循“四零门禁”：零未布通网络（Unrouted）、零 DRC 报错、零孤立死铜（Islands）与零丝印压焊盘/重叠。',
    keyQuestions: [
      { q: '为什么要清理掉铺铜残留的孤立死铜（Isolated Copper）？', a: '没有通过过孔接地的悬浮碎铜片就像一块微型寄生天线和电容耦合板，会吸收附近高速信号噪声并向外二次辐射。' },
      { q: 'DFM 终检除了 DRC 报错，为什么还要专门查酸角、丝印与最小阻焊桥？', a: '密脚 IC 引脚间如果阻焊桥被板厂消掉，SMT 贴片极易连锡桥接；尖锐急性铜皮角在蚀刻时易残液腐蚀断线。' },
    ],
    seniorInsight: '把 14 规则网表审计器 + 改版 Diff + Allegro `prefab_check` 串成投板前强制三联检，能挡掉 90% 的低级返工。',
    inRealBoard: '直接运行本平台自动化工坊生成的 Allegro SKILL `prefab_check` 脚本，一键弹出四零终检报告。',
    benchChecklist: ['Status 面板 Unrouted = 0', 'Out of date shapes = 0 且 DRC = 0', '清理孤立死铜、修整丝印方向与板厂最小线距'],
  },
  's5-3': {
    coreMechanism: 'Gerber（RS-274X）与 NC Drill 是全球 PCB 厂的通用制造语言，每一层分别对应一张独立的黑白曝光底片；ODB++ 则把层叠、网表与坐标打包成一个防错压缩包。',
    keyQuestions: [
      { q: '出光绘最容易漏掉哪一层导致板厂做出废板？', a: '最常漏掉 Board Outline（外形铣边层，板厂不知道从哪切割）、槽孔钻带（NC Route，Type-C 或异形接插件开槽变实心）以及某一层阻焊/钢网。' },
      { q: '为什么建议同时发给板厂一份 IPC-356 飞针测试网表？', a: '板厂飞针测试如果只拿你的 Gerber 反推网络，万一 Gerber 本身导出缺了一根线（如铜皮未更新），板厂会“完美测出你的错板合格”；用 IPC-356 与 Gerber 交叉比对才能抓出导图漏铜！' },
    ],
    seniorInsight: '凡是有阻抗控制（50Ω/90Ω/100Ω）的板子，必须在制板说明（Fab Drawing）里注明“按目标阻抗允许板厂微调线宽 ±10% 并随货附 TDR 阻抗条测试报告”。',
    inRealBoard: '导出 Gerber 时确保所有底片格式精度与钻孔文件单位一致（如 2:5 或 3:5 毫米），防止钻孔与焊盘缩放错位。',
    benchChecklist: ['逐层核对铜层/阻焊/钢网/丝印/外形完整', '同时导出 IPC-356 飞针测试网表', '单独检查异形槽孔钻带'],
  },
  's5-4': {
    coreMechanism: '绝不把刚导出的 Gerber 直接发给板厂！必须用第三方独立查看器（如 CAM350 或嘉立创下单助手 DFM）像板厂工程师一样重新读一遍，因为“第三方能正确解析”才是交付安全的唯一证明。',
    keyQuestions: [
      { q: '拼板时什么时候选 V-Cut，什么时候选邮票孔？', a: '矩形直边且器件不紧贴板边用 V-Cut（省成本、分板快）；异形弧边或板边有伸出接插件（如 USB-C/RJ45）必须用邮票孔 + 工艺边。' },
      { q: 'V-Cut 分板边为什么严禁在 3~5mm 内平行摆放 MLCC 陶瓷电容？', a: 'V-Cut 折板应力会沿切缝垂直传递，脆性 MLCC 极易产生肉眼看不见的内部微裂纹，出厂测试正常、到客户现场受潮后突然内部短路起火！' },
    ],
    seniorInsight: '进入 PVT 试产前必须同步冻结 BOM 第二货源（AVL）、ATE 针床测试点（DFT）与 DVT 四角拉偏报告。',
    relatedSeniorTopicId: 'sr-wcca-reliability',
    inRealBoard: 'SMT 交付三件套必须齐备：清洗过的 BOM（含位号/参数/封装/MPN/是否 DNP）、贴片坐标文件（Pick & Place）与带清晰 1 脚方向的装配位号图 PDF。',
    benchChecklist: ['CAM350 叠加钻孔与焊盘核对零偏移', '确认坐标文件原点与单位、1 脚旋转角无误', '明确标注工艺边 Mark 点与定位孔'],
  },
  's6-1': {
    coreMechanism: '新板首次上电的核心原则是“假设板上一定存在至少一处短路或焊反，绝不让未受控的大电流直接灌入整板”。',
    keyQuestions: [
      { q: '为什么不能直接拿大功率成品电源适配器给首板通电？', a: '成品适配器动辄输出数安培且保护迟缓，一处微小锡珠就能在毫秒内烧断内层走线或炸裂芯片；必须使用带精确恒流上限的可调限流电源。' },
      { q: '为什么首板验收必须跑“1000 次快速上断电（Power Cycling）”？', a: '很多板子单次冷启完全正常，但快速拔插时大电容残压未放干会让芯片处于半带电乱态死机或触发闩锁——这正是 `SYS-08` 掉电主动泄放与看门狗存在的意义！' },
    ],
    seniorInsight: '在每块首板电源输出端与 `R_TOP` 间预留 20Ω 注入电阻，Bring-up 时顺手用 VNA 扫一遍 Bode 图确认 `PM ≥ 45°`，一劳永逸消除量产振荡隐患。',
    relatedSeniorTopicId: 'sr-bode-stability',
    inRealBoard: '严格按“断电镜检极性 → 冷态量全板电源轨对地阻值 → 限流源逐级上电 → 测温查各轨电压与上电时序”四步执行。',
    benchChecklist: ['强光/显微镜扫视极性器件与密脚连锡', '记录所有电源轨冷态对地阻值（建立良品指纹）', '先设极低限流值试通电，再逐步放开并接入 0Ω 后级跳线'],
    relatedCompositeId: 'comp-redundancy-efuse-wdt',
  },
  's6-2': {
    coreMechanism: '万用表读到的是当前测试条件下整条网络的响应。示波器还会通过输入电容、接地和带宽改变观测结果。先列出测点、参考点与目标信号，再选工具。',
    keyQuestions: [
      { q: '长地线测出几百毫伏尖峰，应先改板吗？', a: '地线回路可能拾取开关磁场，寄生电感也会引入振铃。在确认可共地的低压板上固定测点和设置，改用短地弹簧复测，另测探头本底。剩余尖峰再与开关时刻对齐。' },
      { q: '红外测到金属焊盘很凉，能排除过热吗？', a: '光亮金属发射率低，反射环境辐射会让读数偏高或偏低。用已知发射率的参考面校验，核对光斑和负载。壳温不同于结温，只有测点和工况适合时才用手册 ΨJT 估算。' },
    ],
    seniorInsight: '普通台式示波器各通道地夹通常共接 PE。不可接原边热地或半桥开关点，不得断开保护地。隔离变压器不能让普通地夹安全地接到浮动电位。',
    relatedSeniorTopicId: 'sr-pdn-thermal',
    inRealBoard: 'SYS-12 原边和 SYS-04 高边 V_GS 只做波形判读。实测限合格人员按规程使用差模、共模、瞬态额定值和测量类别合适的高压差分探头或隔离输入设备。',
    benchChecklist: ['测纹波按手册选带宽，查跌落用 DC 耦合', '优先看缓冲时钟输出，核对探头输入电容', '普通地夹不得跨接隔离域'],
    relatedCompositeId: 'comp-acdc-flyback-iso',
  },
  's6-3': {
    coreMechanism: '多路报警/联锁链（如 TB_PG 线或/线与）的本质是“把 N 个独立模块的故障信号汇总成一根公共总线上报主控或硬关断执行器”——一旦总线异常，必须用“二分法断开 + 逐点量压降”隔离出真正拉偏总线的那一颗节点。',
    keyQuestions: [
      { q: '9 路并联的开漏报警线被拉死了，怎么快速定位是哪 1 路在作怪？', a: '优先检查各路对应的输入状态（如光耦 LED 侧是否点亮、是否混用了常闭/常开型），再配合断电测各支路漏电或热成像/逐路拆除隔离 0Ω 电阻用二分法最快 3 步锁定元凶！' },
      { q: '为什么光耦报警通道在工厂新板全通，用了两年后突然大面积误报？', a: '光耦在高温下工作数年后 **CTR 电流传输比会衰退 50% 以上**！如果当初按典型 CTR 把副边上拉电阻选太小，老化后光耦再也拉不低总线就会永久误报。' },
    ],
    seniorInsight: '工业继电器线圈切记用“二极管反向串联稳压管”（`SYS-07`）加速释能，防止单二极管拖慢释放把触点拉弧烧死。',
    inRealBoard: '区分常开（NO）与常闭（NC）光耦继电器的失效安全语义：常闭型在掉电或故障时呈现闭合，上电正常时断开；画反或贴反会导致整条链逻辑完全颠倒。',
    benchChecklist: ['先查公共上拉电阻电压与对地阻值', '逐路核对光耦输入 LED 侧导通压降', '确认常开/常闭型号与设计逻辑一致'],
    relatedCompositeId: 'comp-plc-dido-isolated',
  },
  's6-4': {
    coreMechanism: '复杂 ATE/工业整板排障靠的是“原理图切块 + 欧姆定律定量反推 + 良品板指纹对比”：绝不盲目换大芯片，而是用实测电压沿着电阻网络反算每一条支路的真实电流，用证据锁死故障器件。',
    keyQuestions: [
      { q: '当现场遇到一块完全没见过的故障工业板，最稳妥的排障起手式是什么？', a: '① 找同型号良品板建立冷态二极管档/阻值指纹基线；② 优先查双电源域入口与联锁报警链（如 TB_PG）；③ 对异常支路按串联电阻两端压差反算电流，判断是上游供不上电还是下游漏电短路拖垮！' },
      { q: '修好一块故障板后，高级工程师和初级工程师的结案动作有什么本质区别？', a: '初级“换掉烧坏的芯片，板子亮了，结案”；高级按 **8D 报告** 追 5-Why 到能在良品板 100% 复现的物理根因，落实物理防呆/改版并**水平展开（Read-Across）**检查其他所有机种！' },
    ],
    seniorInsight: '把“提醒操作员下次小心点”当成改善措施等于零改善；真正的资深闭环一定是硬件防呆、自动审图规则或 ATE 拦截用例。',
    relatedSeniorTopicId: 'sr-wcca-reliability',
    inRealBoard: '本课复盘思路同样适用于平台内置的 12 套进阶整图与本地 Python 套件中的 `golden_board_diff.py` 良品板指纹比对器。',
    benchChecklist: ['先建立双电源域与联锁链冷态基线', '量异常支路串联电阻两端压差判断电流方向与大小', '换件前先确认外围限流/钳位/电源正常，防止烧毁新件'],
    relatedCompositeId: 'comp-ate-prog-port',
  },
  ...ATE_DIGITAL_DEEP_DIVES,
};
