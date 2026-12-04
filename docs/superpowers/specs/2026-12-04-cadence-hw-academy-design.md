# Cadence 硬件工程师全配套学习平台设计规格书（Design Spec）

- **日期**：2026-12-04
- **项目目录**：`C:\Users\1\.gemini\antigravity\scratch\cadence-hw-academy\`
- **目标用户**：有一定模电/数电与原理图基础、立志成为板级硬件工程师的学习者
- **核心工具栈方向**：Cadence OrCAD Capture CIS + Padstack Editor + Allegro PCB Editor + PSpice（覆盖 17.4 / 22.1 / 23.1 菜单与工作流）
- **交付形态**：React + TypeScript + Vite 模块化工程，经 `vite-plugin-singlefile` 构建出**纯离线单文件 `dist/index.html`**（双击即可在浏览器运行，无需任何后端或网络）

---

## 1. 产品目标与范围边界

### 1.1 核心目标
打造一个离线可随时打开、每天可打卡实操的板级硬件工程学习工作台，覆盖从 **OrCAD 建库画图 → Allegro 叠层/规则/高速布局布线 → 出光绘/DFM 制板 → 上电联调 Debug** 的完整职业闭环，并融合真实工业板卡案例（含 SI-V300 的 `LTM4657` / `LTM4656` 电源、`TLP4176G`/`TLP3215` 光耦联锁、多片 FPGA 配置链与排障经验）。

### 1.2 明确不做的范围（YAGNI）
- 不搭建后台服务器、数据库或用户登录系统；数据全部本地 `localStorage` 持久化，配合 JSON 导出/导入防丢失。
- 不做在线电路仿真引擎（PSpice 仿真以实操配置教程、激励设置与波形判读为主；计算工具箱使用解析公式实时计算）。
- 不覆盖 IC 芯片设计工具（Cadence Virtuoso）。

---

## 2. 总体架构与模块职责

```text
cadence-hw-academy/
├── docs/superpowers/specs/
│   └── 2026-12-04-cadence-hw-academy-design.md
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts                # 配置 vite-plugin-singlefile 输出纯离线单文件
├── vitest.config.ts
└── src/
    ├── main.tsx
    ├── App.tsx                   # 顶部栏 + 左侧导航 + 主工作区路由 + 全局搜索模态框
    ├── index.css                 # 工程风深/浅色 CSS 变量与排版样式
    ├── types/
    │   └── index.ts              # 统一类型定义（Lesson, Project, CheatItem, QuizQuestion, UserProgress）
    ├── utils/
    │   ├── calculators.ts        # 6个纯函数硬件计算引擎（IPC-2221、阻抗、过孔、DCDC分压、RC、LED）
    │   ├── calculators.test.ts   # 计算器单元测试
    │   ├── storage.ts            # localStorage 读写、版本迁移、JSON 导出与严格校验导入
    │   └── storage.test.ts       # 存储模块单元测试
    ├── data/
    │   ├── curriculum.ts         # 6大阶段 × 24节精讲结构化数据（原理、Cadence路径、避坑、思考题）
    │   ├── projects.ts           # 3级实战工坊（规格、框图配置、选型、CM约束、Layout要点、勾选清单）
    │   ├── cheatsheet.ts         # OrCAD快捷键、Allegro命令、env配置模板、DRC/网表报错辞典
    │   └── quiz.ts               # 30道精选工程自测题（按阶段分类 + 实战排错题 + 解析）
    └── components/
        ├── Sidebar.tsx           # 左侧模块导航 + 进度环/条 + Ctrl+K 搜索触发
        ├── SearchModal.tsx       # 全局实时检索（跨课程、实战、命令、DRC、题目）
        ├── Dashboard.tsx         # 学习总览、下一步推荐、6阶段掌握度、JSON备份入口
        ├── CurriculumView.tsx    # 课程目录 + 精讲阅读区 + SVG图解 + 个人笔记 + 打卡
        ├── ProjectsLab.tsx       # 3级实战切换 + 交互系统框图 + 分步骤验收打卡清单
        ├── CheatsheetView.tsx    # 4标签速查 + 搜索过滤 + env文件一键复制
        ├── CalculatorsView.tsx   # 6合1离线计算工具箱 + 动态SVG截面/电路示意 + 工程警告
        ├── QuizView.tsx          # 模考/专项练习 + 即时判分解析 + 错题本重练
        └── diagrams/
            └── EngineeringDiagrams.tsx  # 可复用工程 SVG 图解（4/6层叠层、微带/带状线、Buck环路、3级实战框图）
```

### 2.1 视觉与交互规范
- **双主题切换**：默认深色 EDA 控制台风（背景 `#0B111A` / 面板 `#121A26` / 边框 `#223044` / 主色 `#38BDF8` 信号青 / 强调 `#F59E0B` 示波器琥珀 / 正常 `#10B981` / 警示 `#EF4444`），顶部可一键切换浅色护眼文档风（`#F8FAFC` / `#FFFFFF`）。
- **字体栈**：优先使用系统无衬线中文字体（`Microsoft YaHei UI`, `PingFang SC`, `Segoe UI`）与等宽字体（`Cascadia Code`, `Consolas`, `monospace`）呈现命令、网表与引脚编号——零外部 CDN 字体依赖，保证完全离线正常显示。
- **全局快捷键**：`Ctrl + K` 打开全局搜索，支持搜索任意课程标题、Cadence 命令、DRC 报错码（如 `ALG0036`、`L-L`）或实战检查项，点击直达对应页面。

---

## 3. 六大功能模块详细规格

### 3.1 学习总览（`Dashboard`）
- 4 张核心指标卡：课程完成进度（`X / 24 节`）、实战验收进度（`X / Y 项`）、自测正确率与错题待复习数、学习笔记条数。
- **6 阶段进度矩阵**：可视化展示 Stage 1–6 完成度，点击直达该阶段第一篇未学课程。
- **推荐下一步**：自动定位当前第一篇未打卡课程与当前所处实战关卡。
- **数据备份区**：一键导出 `cadence-hw-progress-YYYYMMDD.json` 与一键导入恢复（含格式校验提示）。

### 3.2 系统化课程中心（`CurriculumView`）
共 **6 大阶段、24 节精讲**（每阶段 4 节）：
1. **Stage 1：Cadence 环境与 OrCAD Capture 规范建库**
   - `1.1` Cadence 17.4/22.1/23.1 工具链文件体系（`.opj/.dsn/.olb/.dra/.psm/.pad/.brd`）与工程目录规范
   - `1.2` OrCAD 符号建库实战：Heterogeneous 多 Part 拆分大型 FPGA/连接器与 BOM 属性规范
   - `1.3` 层级原理图（Flat vs Hierarchical）、Bus 总线、Off-Page Connector 与命名规范
   - `1.4` 原理图 DRC 检查、Annotate 编号、BOM 导出与第一方网表同步 Allegro
2. **Stage 2：Padstack 焊盘与 Allegro 封装制作**
   - `2.1` IPC-7351 焊盘计算与 Padstack Editor（SMD / PTH / 散热盘 Thermal / 阻焊与钢网）
   - `2.2` 阻容/QFP/SOIC 与高密度 BGA（FGG484 1.0mm/0.8mm）/ 异形连接器封装绘制
   - `2.3` 封装必备图层规范（Assembly / Silkscreen / Place_Bound / DFA_Bound / Pin 1 与原点）
   - `2.4` `psmpath / padpath` 路径配置与导入网表常见封装报错定位
3. **Stage 3：Allegro PCB 叠层、规则约束（CM）与布局**
   - `3.1` 2 / 4 / 6 / 8 层典型叠层规划、参考平面连续性与 20H 原则
   - `3.2` Constraint Manager 物理与间距规则（Physical / Spacing / Region 局部规则 / Same Net）
   - `3.3` Electrical 电气约束：差分对（Diff Pair）、相对传播延时等长组（Match Group）
   - `3.4` 模块化交互布局：Cross-Probing、Room 复用、电源/高速/模拟分区与散热规划
4. **Stage 4：高速布线、电源完整性（PI）与 EMC/EMI**
   - `4.1` 高速数字信号布线铁律（回流路径、3W 原则、换层伴随地过孔、严禁跨分割、端接电阻）
   - `4.2` 差分线实战（USB `90Ω` / Ethernet & PCIe `100Ω`、Phase Tuning 等长绕线与参考层开窗）
   - `4.3` 电源树与大电流设计（DCDC 开关热环路最小化、Kelvin 远端 Sense、去耦电容就近摆放）
   - `4.4` 模数混合隔离与接口防护（光耦隔离带、精密模拟护环、TVS/共模扼流圈布局）
5. **Stage 5：PSpice 仿真基础、DFM 检查与生产出图**
   - `5.1` PSpice 实用仿真入门（RC 滤波扫频、DCDC 上电瞬态、MOS/光耦开关波形验证）
   - `5.2` Allegro 投板前终检（零 Unrouted/零 DRC、死铜孤铜清理、丝印规避焊盘、可制造性审查）
   - `5.3` 光绘文件完整输出（Artwork Gerber RS-274X / ODB++、NC Drill 钻孔、坐标与装配图）
   - `5.4` CAM350 / 嘉立创 DFM 核图、拼板（V-Cut / 邮票孔）与 SMT 交付包清单
6. **Stage 6：硬件上电 Debug 与工业板卡排障实战**
   - `6.1` 新板首次上电铁律（外观镜检 → 静态对地阻抗 → 限流源上电 → 逐级起电核验）
   - `6.2` 万用表与示波器排障秘籍（在板二极管档 0.64V 旁路识别、电源纹波测法、SPI/JTAG/时钟抓取）
   - `6.3` 电源与联锁报警链典型故障（PGOOD 线或下拉、光耦常开/常闭极性、环路振荡）
   - `6.4` SI-V300 工业板卡真机拆解实战（`TB128MPLUS` 双域电源 + 9 路 `TB_PG` 光耦链 + `LTM4657` + `CF3_LED` 压降排障复盘）

**每节课程标准结构**：学习目标 → 核心原理与图解 → Cadence 实操步骤（标注菜单路径/命令）→ 工程师避坑清单 → 实操小任务 → 个人笔记输入（自动保存）+ 「标记已掌握」按钮。

### 3.3 3 级进阶实战工坊（`ProjectsLab`）
每个项目均含：**规格参数表 + SVG 系统框图 + 关键芯片选型表 + 叠层与 CM 约束规则表 + Layout 分步指导 + 可持久勾选的「原理图 / Layout / 生产 / Debug」验收单**：
- **Level 1**：2 层 USB-C 电源与双路隔离串口调试板（入门全流程闭环）
- **Level 2**：4 层 STM32 + 以太网（RMII + 变压器）+ RS485 工业控制核心板（含 4 层标准叠层与 Review 挑错题）
- **Level 3**：6 层 FPGA（Artix-7 `FGG484`）+ 高速总线工业测试主控板（融入 SI-V300 的 `LTM4657`/`LTM4656` 模块电源、9 路光耦 `TB_PG` 联锁、`CDCD800` PCIe 时钟扇出、多片 JTAG/SPI 配置链与上电 Debug 实战清单）

### 3.4 Cadence 速查手册（`CheatsheetView`）
4 个分类标签 + 实时过滤搜索：
1. **OrCAD Capture 快捷键与操作**（不少于 22 条）
2. **Allegro PCB 命令与热键**（不少于 24 条）
3. **高效 `pcbenv/env` 快捷键配置模板**（带详细中文注释 + 一键复制到剪贴板）
4. **网表与 Allegro DRC 报错速查辞典**（不少于 16 条高频报错代码、成因与解决步骤）

### 3.5 硬件离线计算工具箱（`CalculatorsView`）
6 个纯前端实时计算器（所有数学函数独立放在 `src/utils/calculators.ts`）：
1. **IPC-2221 走线载流与线宽**：依据 IPC-2221 公式 $I = k \cdot \Delta T^{0.44} \cdot A^{0.725}$（外层 $k=0.048$，内层 $k=0.024$），输出截面积、推荐线宽（mil / mm）及给定长度下的铜箔压降。
2. **微带线 / 带状线特征阻抗估算**：基于 IPC-2141 / Hammerstad 近似公式估算单端与差分阻抗，配动态 SVG 截面图并标注「投板前以板厂阻抗叠层表为准」。
3. **过孔载流与寄生电感**：依据通孔镀铜厚度（默认 1 mil / 25μm）按 IPC-2221 估算单孔载流、按 $L \approx 5.08h[\ln(4h/d)+1]$（nH）估算电感，并给出目标总电流所需最少并联过孔数（含 1.5x 安全裕量）。
4. **DCDC 分压反馈电阻匹配**：给定 $V_{\text{out}}$、$V_{\text{ref}}$（预设 `0.6V / 0.8V / 1.0V / 1.2V / 1.25V`）及下电阻 $R_{\text{bot}}$，自动在 E96 1% 标准阻值序列中寻找最佳 $R_{\text{top}}$，输出实际电压与误差百分比。
5. **RC 低通滤波与数字边沿**：计算截止频率 $f_c = \frac{1}{2\pi RC}$、时间常数 $\tau = RC$、10%–90% 上升时间 $t_r \approx 2.2\tau$，并按输入信号频率给出“可能过度削边”预警。
6. **LED 限流电阻与功耗**：计算理论阻值、推荐 E24 标准阻值、实际电流、电阻功耗及推荐封装（0402 / 0603 / 0805 / 1206），附在板阳极/阴极实测压降速查说明。

### 3.6 自测题库与错题本（`QuizView`）
- 内置 **30 道精选工程单选题**，覆盖 Stage 1–6 及实战场景排错（每题含题干、4 选项、正确答案、详细解析、关联课程 ID）。
- 支持 3 种模式：**按阶段专项刷题**、**随机 10 题综合模考**、**错题本专练**。
- 答错自动收录到 `wrongQuestionIds`，在错题本答对后可手动移出或自动移出。

---

## 4. 状态持久化与容错设计

```ts
export interface UserProgress {
  version: 1;
  theme: 'dark' | 'light';
  completedLessons: string[];                  // 如 ['s1-1', 's1-2']
  lessonNotes: Record<string, string>;         // lessonId -> 个人 Markdown/纯文本笔记
  projectChecks: Record<string, string[]>;     // projectId -> 已勾选验收项 ID 列表
  quizHistory: {
    totalAnswered: number;
    totalCorrect: number;
    wrongQuestionIds: string[];
  };
  updatedAt: string;
}
```
- **容错规则**：
  - `localStorage` 读取失败（隐私模式、配额满或 JSON 损坏）时，自动回退到干净默认状态而不白屏。
  - 导入 JSON 备份时执行结构与字段类型校验，非法文件弹出明确中文错误提示，绝不覆盖现有有效进度。
  - 数值输入框对 `NaN`、零或负数输入做安全边界保护，避免计算器出现 `Infinity` 或 `NaN`。

---

## 5. 验证与验收标准

1. **单元测试（Vitest）**：
   - `calculators.test.ts`：覆盖全部 6 个计算器的标准工程算例（如 1A 1oz 外层 10℃ 温升、50Ω 微带线、LTM4657 0.6V 基准转 3.3V/1.8V 分压、3.3V 绿灯 330Ω 电流）与非法输入边界。
   - `storage.test.ts`：覆盖默认初始化、保存/读取、损坏 JSON 恢复、合法与非法备份文件导入校验。
2. **类型与离线构建验证**：
   - `npx tsc --noEmit` 零错误；
   - `npm run build` 生成单一完整自包含离线文件 `dist/index.html`（无外部网络资源依赖）。
3. **浏览器实机目检**：
   - 启动本地预览并在浏览器中验证全部 6 大模块渲染、深/浅色切换、`Ctrl+K` 全局搜索、计算器联动、实战打卡、题库交卷与错题本功能，确认控制台零报错。
