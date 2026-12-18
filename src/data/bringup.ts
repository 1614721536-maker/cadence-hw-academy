import type { BringupGuideEntry } from '../types';

/**
 * 硬件工程师最小嵌入式 Bring-up 自测速查
 * 定位：不卷嵌入式软件架构，只覆盖“看懂软件同事代码 + 回板自己测通硬件 + 示波器定界软件锅/硬件锅”的核心 20%。
 */
export const BRINGUP_GUIDES: BringupGuideEntry[] = [
  {
    id: 'bringup-1',
    group: '看懂软件代码',
    badge: 'GPIO 电气',
    title: '看懂 GPIO 推挽 / 开漏 / 上下拉 / 复用（对应真实管子结构）',
    whenToUse: '打开 STM32CubeMX 配引脚、或看软件初始化代码时，搞清每个模式对应芯片内部哪颗 MOS 管。',
    plainDecode: [
      '推挽输出（Output_PP）：芯片内部上管 PMOS + 下管 NMOS 交替导通。写 1 强拉到 3.3V，写 0 强拉到 0V，驱动 LED、MOS 管栅极、电源 EN 使能脚、SPI 信号线一律用推挽。',
      '开漏输出（Output_OD）：芯片内部只留一颗下管 NMOS，写 0 拉到 0V，写 1 时 NMOS 关断呈高阻态（悬空），必须靠外部上拉电阻（如 4.7kΩ 接 3.3V 或 5V）把电平拉高！I2C 总线、多路中断线（线与）、3.3V 控 5V（选 FT 容忍 5V 引脚）必须用开漏。',
      '复用功能（AF_PP / AF_OD）：引脚不再归 CPU 用 HAL_GPIO_WritePin 管，而是内部开关切给了硬件外设（如 UART、SPI、I2C、定时器 PWM）。写代码发现 WritePin 没反应，八成是引脚配成了 AF 复用模式。',
      '上下拉（Pull-Up / Pull-Down / NoPull）：芯片内部自带约 30kΩ~50kΩ 弱电阻。悬空输入脚（Floating）极易受干扰狂触发中断，按钮/PG 反馈脚要么外部加 10kΩ 上拉，要么软件开内部上拉。',
    ],
    codeTitle: 'STM32 HAL 常见引脚初始化速译（看到就能秒懂）',
    code: `// 1. 推挽输出：写 1=3.3V，写 0=0V（用于 LED / 继电器驱动 / 电源 EN 脚）
GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
GPIO_InitStruct.Pull = GPIO_NOPULL;

// 2. 开漏输出：写 0=0V，写 1=高阻靠外部上拉（用于 I2C / 多路共享信号）
GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_OD;
GPIO_InitStruct.Pull = GPIO_PULLUP; // 外部仍必须焊 4.7kΩ 上拉！

// 3. 复用推挽：引脚交给片内 SPI/UART/PWM 外设接管
GPIO_InitStruct.Mode = GPIO_MODE_AF_PP;`,
    benchCheck:
      '万用表直流电压档测引脚对 GND：推挽写 1 应实测 ≈3.30V、写 0 应 ≈0.02V；开漏未焊外部上拉时写 1 会漂在 0.8V~1.8V 悬空电压，焊上 4.7kΩ 上拉到 3.3V 后应立刻回到 3.30V。',
    hwVsSw: {
      hwSide: '推挽写 1 但引脚只升到 1.1V 且芯片发烫 → 外部电路短路到 GND 或负载电流超 20mA（忘加三极管/MOS 缓冲）。',
      swSide: '万用表测引脚一直浮在 0.5V 左右、改代码毫无变化 → 没开对应 GPIO 时钟（__HAL_RCC_GPIOx_CLK_ENABLE）或误配成了 AF 复用/模拟输入模式。',
    },
  },
  {
    id: 'bringup-2',
    group: '看懂软件代码',
    badge: 'C 语言翻译',
    title: '看懂嵌入式 C 高频符号：0x / 位操作 / volatile / 指针箭头',
    whenToUse: '看软件同事写的芯片驱动、寄存器配置或 ATE 测试脚本，遇到满屏 <<、|=、&=~、0x、volatile 不再发懵。',
    plainDecode: [
      '0x 开头是十六进制，每 1 位 = 4 个二进制 bit：例如 0x01 = 0000_0001（第 0 脚高），0x80 = 1000_0000（第 7 脚高），0xFF = 1111_1111（8 位全高）。看芯片手册寄存器位图时，4 位一划直接口算。',
      '左移 (1U << n)：把数字 1 挪到第 n 位（从 bit0 开始数）。例如 (1U << 3) 就是二进制 0000_1000（即 0x08），专门用来精准选中芯片寄存器里的某一个开关位。',
      '置 1 用 |=，清 0 用 &= ~：reg |= (1U << 3) 只把 bit3 改成 1，其它 7 位保持原样；reg &= ~(1U << 3) 只把 bit3 清成 0，其它位不动。千万别直接写 reg = 0x08，否则会把同一寄存器里其它通道全关掉！',
      'volatile 关键字：告诉编译器“这个变量连着真实硬件引脚/寄存器，外部随时会变，每次必须老老实实去读硬件，不许私自缓存优化”。很多新手死等状态脚却卡死，就是漏了 volatile。',
      '指针箭头 hspi1->Instance：结构体变量用点 . 访问成员，指向结构体的指针用箭头 -> 访问成员，你可以直接把它理解为“操作哪一路硬件外设的遥控器”。',
    ],
    codeTitle: '硬件人必认的 6 行核心位操作模板',
    code: `uint8_t ctrl = 0x01;       // 二进制 0000_0001：bit0=1(电源总开关开)

ctrl |=  (1U << 3);        // 把 bit3 置 1 -> 0000_1001 (0x09)，不动 bit0
ctrl &= ~(1U << 3);        // 把 bit3 清 0 -> 0000_0001 (0x01)，不动 bit0
ctrl ^=  (1U << 0);        // 把 bit0 取反（1变0，0变1），常用于电平翻转

if ((status & (1U << 5)) != 0) {
  // 检查芯片状态寄存器 bit5（例如 PowerGood / Ready 标志位）是否为 1
}

volatile uint32_t *reg = (volatile uint32_t *)0x40020014; // 直接映射硬件寄存器地址`,
    benchCheck:
      '改完芯片配置寄存器后，用 I2C/SPI 把同一个寄存器地址再读回来打印 0x 十六进制值，确认目标 bit 真的变成了 1 或 0；如果是控制输出使能位，同步用万用表测对应外部引脚电压是否跳变。',
    hwVsSw: {
      hwSide: '软件发完写入命令后再读回寄存器值始终为 0x00 或 0xFF → 芯片没上电、复位脚被拉低、或总线焊接开路/短路。',
      swSide: '单步调试能写入，但全速运行就失效，或者写完通道 B 导致通道 A 突然关闭 → 漏写 volatile 被优化，或直接用 = 覆盖了整字节而没用 |= / &=~。',
    },
  },
  {
    id: 'bringup-3',
    group: '看懂软件代码',
    badge: 'ST-Link 排障',
    title: 'MCU 最小系统上电与 SWD 烧录排障（连不上烧录器怎么查）',
    whenToUse: '新板焊完第一次插 ST-Link / J-Link，报 No target connected、Cannot halt target，或烧录成功但程序完全不跑。',
    plainDecode: [
      'SWD 最小 4 线制：SWDIO、SWCLK、GND、VCC（参考电压检测脚，给烧录器判断目标板是 3.3V 还是 1.8V；共地 GND 断了必连不上）。建议顺手引出 NRST，芯片休眠锁死时靠硬复位救砖。',
      'BOOT0 引脚决定从哪启动：正常跑用户 Flash 程序必须 BOOT0 = 0V（通过 10kΩ 下拉到 GND）；如果悬空飘成高电平，MCU 会跑进内部出厂 Bootloader，现象是程序烧进去了但上电完全不执行！',
      'STM32F4/H7 系列的 VCAP 引脚是内部 1.2V 核压 LDO 输出脚，必须外接 2.2μF X7R 电容到 GND（绝不能接 3.3V！）；漏焊电容或错接电源会直接导致核压起不来、SWD 彻底失联。',
      '外部晶振（HSE）没起振的经典坑：软件默认配置用外部 8MHz/25MHz 晶振，结果晶振负载电容焊错或虚焊，代码会死卡在 SystemClock_Config() 里的 Error_Handler()。排障必杀技：CubeMX 临时改成内部 HSI 时钟重新烧录，立刻能跑就 100% 坐实外部晶振硬件问题！',
    ],
    codeTitle: '上电与 SWD 排障 6 步万用表点检表（按顺序测，3 分钟定界）',
    code: `Step 1. 断电测 3.3V 对 GND 二极管档/电阻档：确认无短路（> 几百 Ω）
Step 2. 上电测所有 VDD / VDDA 引脚：必须 3.25V ~ 3.35V（VDDA 漏接会连不上！）
Step 3. 若是 F4/F7/H7 测 VCAP_1 / VCAP_2：必须 ≈ 1.15V ~ 1.25V
Step 4. 测 NRST 引脚：正常应为 3.3V（若一直 < 0.8V，查复位电容漏电或按钮卡死）
Step 5. 测 BOOT0 引脚：正常必须 0.00V（绝不能悬空！）
Step 6. CubeMX 改用内部 HSI 时钟 + 点灯：若瞬间跑通 -> 立刻去查外部晶振与起振电容`,
    benchCheck:
      '万用表按 Step 1~5 逐脚核对；若怀疑外部晶振未起振，示波器探头打到 ×10 档（减少探头电容停振风险）测晶振 OSC_OUT 脚，正常应看到 8MHz/25MHz 约 0.5V~1.2Vpp 正弦波。',
    hwVsSw: {
      hwSide: 'VDD/VDDA 缺一路、VCAP 漏电容、BOOT0 悬空、SWDIO/SWCLK 接反、或外部晶振虚焊导致停振。',
      swSide: '代码里把 PA13/PA14（SWDIO/SWCLK）误配成了普通 GPIO 导致第二次再也连不上 → 在 ST-Link Utility / CubeProgrammer 勾选 Connect Under Reset，按住复位键点连接即可救回。',
    },
  },
  {
    id: 'bringup-4',
    group: '5大测板小程序',
    badge: '测板 #1 GPIO',
    title: 'GPIO 翻转小程序（验证电源 EN / MOS 管 / 继电器 / 光耦）',
    whenToUse: '新板冒烟测试通过后的第一段程序：不用懂任何外设，10 行代码验证 MCU 活着 + 后级功率开关电路正常。',
    plainDecode: [
      'HAL_GPIO_TogglePin(LED_GPIO_Port, LED_Pin) 每次执行就把该引脚电平翻一次（0V ↔ 3.3V）；配合 HAL_Delay(500) 就是 1Hz（亮 0.5 秒、灭 0.5 秒）的慢方波，用普通万用表就能肉眼盯着看跳变。',
      '修板/验板神技：把目标换成你板子上的 DC-DC 使能脚（BUCK_EN）、NMOS 栅极（RELAY_DRV）或光耦输入脚，把延时改成 2000ms（2 秒开、2 秒关），拿着万用表顺着后级逐点测电压，一眼找出哪颗电阻/MOS 管没导通！',
      '别忘了看驱动电流极限：STM32 单个 IO 持续拉/灌电流一般 ≤ 8~20mA，驱动继电器、大功率 LED 或大容性负载前必须经过三极管/NMOS/ULN2803 缓冲。',
    ],
    codeTitle: '放进 main.c 的 while(1) 就能直接测板（10 行）',
    code: `/* USER CODE BEGIN WHILE */
while (1)
{
  // 每 1 秒翻转一次控制脚：0V <-> 3.3V（万用表肉眼可测）
  HAL_GPIO_TogglePin(TEST_OUT_GPIO_Port, TEST_OUT_Pin);
  HAL_Delay(1000);

  // 如需顺手测输入脚（比如电源 PowerGood 或按键），可把状态同步到 LED
  GPIO_PinState pg = HAL_GPIO_ReadPin(PWR_PG_GPIO_Port, PWR_PG_Pin);
  HAL_GPIO_WritePin(LED_GPIO_Port, LED_Pin, pg);
}
/* USER CODE END WHILE */`,
    benchCheck:
      '万用表直流档测 MCU 引脚：应 1 秒 0.00V、1 秒 3.30V 规律跳变；再测后级 NMOS 漏极（D 脚）或电源输出端：应在 0V 与目标输出电压（如 12V/5V）之间同步切换。',
    hwVsSw: {
      hwSide: 'MCU 引脚已正常 0V/3.3V 跳变，但后级负载不动作 → 检查限流电阻阻值过大、NMOS Vgs(th) 选太高（3.3V 推不动 5V/10V 阈值管）、或续流二极管焊反短路。',
      swSide: '程序烧录成功但延时明显不对（写 1000ms 实际闪得飞快或慢 3 倍）→ CubeMX 外部晶振频率填错（比如板子焊 8MHz 代码填了 25MHz），导致 SysTick 基准全偏。',
    },
  },
  {
    id: 'bringup-5',
    group: '5大测板小程序',
    badge: '测板 #2 UART',
    title: 'UART 串口打印小程序（不折腾重定向，直接把数据吐到电脑）',
    whenToUse: '想在电脑串口助手里实时看到板子的电压、芯片 ID、故障码，又不想折腾 printf / MicroLIB 重定向配置。',
    plainDecode: [
      '硬件工程师最省事的打印写法：直接用 C 标准库 snprintf 把数字拼成字符串，再调一行 HAL_UART_Transmit 发出去——Keil / CubeIDE / GCC 全通吃，永不踩 printf 卡死（半主机模式）的坑！',
      '物理接线铁律：板子 TX 接 USB-TTL 的 RX，板子 RX 接 USB-TTL 的 TX，GND 必须互连！如果板子是 RS232/RS485，记住 TTL（0/3.3V）不能直连 RS232（±12V），会直接击穿 MCU 串口脚。',
      '串口助手参数对齐：最常用 115200 波特率、8 数据位、无校验、1 停止位（简称 115200 8N1），且把 USB-TTL 跳线帽拨到 3.3V 电平。',
    ],
    codeTitle: '免重定向 6 行安全打印模板（需 #include <stdio.h> 与 <string.h>）',
    code: `char msg[96];
uint32_t cnt = 0;

while (1)
{
  // 把整数或电压毫伏值格式化进字符串（避免部分编译器不开浮点 printf）
  int len = snprintf(msg, sizeof(msg), "[BRINGUP] tick=%lu, status=OK\\r\\n", cnt++);
  HAL_UART_Transmit(&huart1, (uint8_t *)msg, (uint16_t)len, 100);
  HAL_Delay(500);
}`,
    benchCheck:
      '示波器探头夹 MCU 的 UART_TX 脚，单次触发下降沿：空闲态必须稳定在 3.3V；发送 0x55（二进制 01010101）时测最窄单 bit 脉宽，115200 波特率标准值为 1 / 115200 ≈ 8.68 μs（允许误差 ±2%）。',
    hwVsSw: {
      hwSide: 'TX 引脚示波器有清晰 3.3V 方波但电脑串口助手完全空白 → 90% 是 TX/RX 接反（TX 连了 TX）或 GND 没接通、CH340 驱动未装。',
      swSide: '电脑收到一堆乱码（如 0xFE 0x80 乱跳）→ 用示波器量 1 bit 宽度：若实测不是 8.68 μs（例如测出 27 μs），就是软件系统时钟/晶振参数配错，导致实际波特率严重跑偏！',
    },
  },
  {
    id: 'bringup-6',
    group: '5大测板小程序',
    badge: '测板 #3 I2C',
    title: 'I2C 总线扫地址 & 读芯片 ID（一秒验焊接与上拉电阻）',
    whenToUse: '板子上挂了 EEPROM、温度传感器、PMIC、INA226 电流计、IO 扩展芯片，回板第一时间确认总线上所有芯片是否都在线。',
    plainDecode: [
      '全行业头号坑——7 位地址 vs 8 位地址：芯片手册一般写 7 位地址（如 INA226 是 0x40，AT24C02 是 0x50），但 STM32 HAL 库要求传左移 1 位后的 8 位地址（addr << 1，即 0x80、0xA0）！没左移一定收不到 ACK。',
      '硬件前置条件：SCL 和 SDA 都是开漏（Open-Drain），两条线上必须各有 1 颗上拉电阻（常用 4.7kΩ 接 3.3V；高速 400kHz 或总线长时改用 2.2kΩ）。不焊上拉电阻，总线永远死在 0V。',
      '如何用示波器看懂 ACK（应答）：主机发完 7 位地址 + 1 位读写位（共 8 个 SCL 脉冲）后，会在第 9 个 SCL 时钟放开 SDA；如果从芯片活着且地址对，它会把 SDA 拉低到 0V（ACK）；如果 SDA 维持 3.3V 高电平（NACK），说明没人搭理你。',
    ],
    codeTitle: 'I2C 全总线地址扫描 + 读寄存器验证模板',
    code: `char buf[64];
// 1. 扫描 0x08 ~ 0x77 所有合法 7 位 I2C 地址
for (uint8_t addr7 = 0x08; addr7 <= 0x77; addr7++)
{
  // 注意：STM32 HAL 必须把 7 位地址左移 1 位 (addr7 << 1)！
  if (HAL_I2C_IsDeviceReady(&hi2c1, (uint16_t)(addr7 << 1), 2, 10) == HAL_OK)
  {
    int n = snprintf(buf, sizeof(buf), "Found I2C dev at 7-bit 0x%02X\\r\\n", addr7);
    HAL_UART_Transmit(&huart1, (uint8_t *)buf, (uint16_t)n, 100);
  }
}

// 2. 读从芯片 ID 寄存器（示例：7位地址 0x40，读 0xFE 寄存器 2 字节）
uint8_t id[2] = {0};
HAL_I2C_Mem_Read(&hi2c1, (0x40 << 1), 0xFE, I2C_MEMADD_SIZE_8BIT, id, 2, 100);`,
    benchCheck:
      '示波器双通道同时测 SCL 和 SDA：空闲时两条线都应为 3.30V；通信时看上升沿是否像“鲨鱼鳍”一样爬坡太慢（>1μs 说明上拉电阻太大或总线电容超标）；看第 9 个 SCL 脉冲期间 SDA 是否拉低确认 ACK。',
    hwVsSw: {
      hwSide: 'SCL 发出 9 个标准方波，地址字节解码完全正确，但第 9 位是 NACK，或 SDA 一直被死拉在 0V → 查从芯片供电/复位脚、A0/A1 地址脚上下拉焊接、焊盘虚焊连锡、或上拉电阻漏焊。',
      swSide: '扫描全程 SCL/SDA 纹丝不动一直 3.3V，或解码出的地址正好是手册值的一半 → 引脚没配成 I2C 复用开漏，或忘写 (addr7 << 1) 左移 1 位。',
    },
  },
  {
    id: 'bringup-7',
    group: '5大测板小程序',
    badge: '测板 #4 SPI',
    title: 'SPI 读 Flash / ADC / DAC 芯片 ID（秒懂 CPOL/CPHA 极性）',
    whenToUse: '板上有 SPI Flash（W25Qxx）、高速 ADC/DAC、数字电位器或 ATE 继电器移位寄存器（74HC595/MAX4820），验证读写链路。',
    plainDecode: [
      'SPI 4 根线各干各的，绝不会接反：SCK（时钟，主机出）、MOSI（主机发→从机收）、MISO（从机发→主机收）、CS/NSS（片选，低电平有效）。记住：硬件接法是直连（MOSI 接从机 MOSI/SDI，MISO 接从机 MISO/SDO），不要像 UART 那样交叉！',
      '同步全双工的本质：主机每发 1 个字节时钟，同时就会从 MISO 采回 1 个字节。所以读数据时，主机往往要发 0xFF（哑字节 Dummy Byte）给从机“提供时钟”，从机才能把数据吐出来。',
      'CPOL 与 CPHA 怎么看手册不懵：CPOL=0 表示空闲时 SCK 为低电平（1 为高）；CPHA=0 表示在时钟第 1 个跳变沿采样（1 为第 2 个边沿）。95% 的芯片支持 Mode 0（CPOL=0, CPHA=0）或 Mode 3（CPOL=1, CPHA=1），两头必须一致，否则读出的数据会整体错位 1 bit！',
      '片选 CS 强烈建议软件控普通 GPIO 推挽输出（拉低 → 收发 → 拉高），比硬件自动 NSS 稳定 10 倍，且更容易在示波器上当触发信号！',
    ],
    codeTitle: 'SPI 读 W25Q128 Flash JEDEC ID（正常应返回 EF 40 18）',
    code: `uint8_t tx[4] = { 0x9F, 0xFF, 0xFF, 0xFF }; // 0x9F=读ID命令，后3个0xFF提供时钟
uint8_t rx[4] = { 0 };

HAL_GPIO_WritePin(FLASH_CS_GPIO_Port, FLASH_CS_Pin, GPIO_PIN_RESET); // 1. CS拉低选中
HAL_SPI_TransmitReceive(&hspi1, tx, rx, 4, 100);                     // 2. 同时收发4字节
HAL_GPIO_WritePin(FLASH_CS_GPIO_Port, FLASH_CS_Pin, GPIO_PIN_SET);   // 3. CS拉高结束

// 正常 W25Q128 会打印: JEDEC ID = EF 40 18
char buf[64];
int n = snprintf(buf, sizeof(buf), "JEDEC ID = %02X %02X %02X\\r\\n", rx[1], rx[2], rx[3]);
HAL_UART_Transmit(&huart1, (uint8_t *)buf, (uint16_t)n, 100);`,
    benchCheck:
      '示波器 CH1 接 CS（设下降沿触发）、CH2 接 SCK、CH3 接 MOSI、CH4 接 MISO：先确认 CS 确实在传输期间保持 0V；再看 SCK 有 32 个干净脉冲（无严重过冲振铃，否则串 22~33Ω 阻尼电阻）；最后看 MISO 是否有真实电平跳动。',
    hwVsSw: {
      hwSide: 'CS/SCK/MOSI 波形完美，但 MISO 一直死在 3.3V（全读 0xFF）或 0V（全读 0x00）→ 查从机供电、WP/HOLD 引脚是否被拉低锁死、MISO 虚焊或与另一个同总线从机 CS 冲突。',
      swSide: 'MISO 上示波器明明看到有波形吐出，但代码读出来的字节刚好左移/右移了一位（例如 0xEF 读成 0xDF 或 0x77）→ CPOL/CPHA 模式配错，或 SPI 波特率太高（先降频到 1MHz 以下测通再提速）。',
    },
  },
  {
    id: 'bringup-8',
    group: '5大测板小程序',
    badge: '测板 #5 ADC/PWM',
    title: 'ADC 采样换算 & PWM 输出小程序（验分压采集与调压/驱动电路）',
    whenToUse: '验证板卡电压监测分压网络（如 24V 分压进 ADC）、电流采样运放输出，或发 PWM 测风扇/背光/PWM-to-DAC 电路。',
    plainDecode: [
      '12 位 ADC 读数 raw 范围是 0 ~ 4095（2^12 - 1），换算成引脚实际电压公式：Vpin = raw × VREF / 4095。若前端有电阻分压（如 R1=100kΩ、R2=10kΩ，分压比 1/11），原电压 Vin = Vpin × (R1 + R2) / R2。',
      '硬件实测精度杀手：如果采样电阻阻值过大（如 1MΩ）且 ADC 引脚没并 10nF 滤波电容，MCU 内部采样电容充电不足会导致读数严重偏低——软件把 ADC 采样时间（SamplingTime）调到最大（如 480 Cycles）可立刻验证是不是源阻抗太大！',
      '定时器 PWM 只有 3 个核心数字：预分频 PSC（先把 72MHz 降频）、重装载 ARR（决定周期/频率）、比较值 CCR（决定高电平占空比）。公式：f_pwm = f_tim / ((PSC+1)×(ARR+1))，占空比 Duty = CCR / (ARR+1)。',
    ],
    codeTitle: '单次阻塞读 ADC 电压 + 开启 1kHz 30% 占空比 PWM',
    code: `// --- A. 开启 PWM（假设定时器时钟 72MHz，CubeMX 设 PSC=71, ARR=999 -> 1kHz）---
HAL_TIM_PWM_Start(&htim2, TIM_CHANNEL_1);
__HAL_TIM_SET_COMPARE(&htim2, TIM_CHANNEL_1, 300); // CCR=300 -> 占空比 300/1000 = 30%

// --- B. 轮询读取一次 12 位 ADC 并换算为毫伏（VREF=3300mV）---
HAL_ADC_Start(&hadc1);
if (HAL_ADC_PollForConversion(&hadc1, 50) == HAL_OK)
{
  uint32_t raw = HAL_ADC_GetValue(&hadc1);
  uint32_t mv  = (raw * 3300UL) / 4095UL;   // 引脚实测毫伏值
  char buf[64];
  int n = snprintf(buf, sizeof(buf), "ADC raw=%lu -> %lu mV\\r\\n", raw, mv);
  HAL_UART_Transmit(&huart1, (uint8_t *)buf, (uint16_t)n, 100);
}`,
    benchCheck:
      '测 ADC：用四位半万用表直接量 MCU 的 ADC 引脚电压，与串口打印的 mv 值对比（正常误差应 < ±15mV，同时量一下 VDDA/VREF+ 实际是不是 3.30V）。测 PWM：示波器直接读 Freq（1.00kHz）与 +Duty（30.0%）。',
    hwVsSw: {
      hwSide: '万用表量引脚是 1.65V，但打印值狂跳或系统性偏低 100mV → 查 VDDA/VREF+ 磁珠压降、模拟地噪声、或前端分压电阻阻值过大（>100kΩ 且无 10nF 储能电容）。',
      swSide: 'PWM 引脚一直高电平或一直 0V → 忘了调 HAL_TIM_PWM_Start()，或高级定时器（TIM1/TIM8）忘了开主输出使能（MOE），或 CCR 设得大于 ARR 导致 100% 占空比。',
    },
  },
  {
    id: 'bringup-9',
    group: '软硬联调定界',
    badge: '定责速查',
    title: '软硬件联调 5 大扯皮现场：示波器 1 分钟定界谁的锅',
    whenToUse: 'ATE 修板或新板联调时，软件说“我代码在 demo 板好好的”，硬件说“我万用表量电压都正常”——拿示波器直接用证据说话。',
    plainDecode: [
      '现场 1｜一吸合继电器/大负载，MCU 就复位死机：示波器 CH1 夹 3.3V 电源（直流耦合、下降沿 3.0V 触发），CH2 夹 NRST。如果开关瞬间 3.3V 往下砸出一个 >300mV 的深坑（跌破 BOR 欠压复位门限），100% 是硬件电源去耦不足/续流二极管漏焊/地弹；若 3.3V 和 NRST 平得像一条直线却重启，去查软件看门狗超时或 HardFault 越界。',
      '现场 2｜通信偶尔丢包/校验错：示波器开无限余晖（Persistence）抓波形。若看到明显振铃过冲、边沿圆弧爬坡太慢、或相邻信号串扰毛刺，是硬件匹配电阻/上拉/回流问题；若物理波形横平竖直、眼图干净但帧内容错乱，是软件 DMA 缓冲区覆盖或中断优先级抢占。',
      '现场 3｜板子工作几小时后死机，按复位又好：先测复位原因寄存器（RCC->CSR）看是不是 IWDG/WWDG 看门狗或 BOR 欠压复位；同时用红外热像仪非接触测量 LDO、Buck、驱动芯片温升，排除过温热关断（Thermal Shutdown）。',
      '现场 4｜芯片完全没反应（无输出/不回数据）：遵循“电源 → 复位 → 时钟 → 使能 → 信号”五步硬查法。示波器直接在芯片引脚根部（不是 MCU 端！）确认这 5 个条件全部满足后再找软件查协议和寄存器顺序。',
      '现场 5｜外部中断脚没按按钮就狂进中断：示波器打到交流耦合放大看该引脚，若存在几十毫伏~几百毫伏工频/开关噪声且引脚悬空，是硬件未加 10kΩ 上拉/下拉及 100nF 消抖电容；若引脚稳稳停在 3.3V 却反复触发，是软件中断标志位未清除。',
    ],
    codeTitle: '上电第一行打印“上次到底怎么死的”（STM32 复位原因诊断代码）',
    code: `// 放在 main() 初始化完串口后立刻执行，一眼分清掉电复位 vs 看门狗死机！
uint32_t csr = RCC->CSR;
if (csr & RCC_CSR_BORRSTF)  uart_puts("Reset: BOR (电源跌落/欠压复位 -> 查硬件电源!)\\r\\n");
if (csr & RCC_CSR_PINRSTF)  uart_puts("Reset: NRST Pin (外部复位脚拉低)\\r\\n");
if (csr & RCC_CSR_IWDGRSTF) uart_puts("Reset: IWDG (独立看门狗超时 -> 查软件卡死!)\\r\\n");
if (csr & RCC_CSR_SFTRSTF)  uart_puts("Reset: Software (软件主动复位)\\r\\n");
__HAL_RCC_CLEAR_RESET_FLAGS(); // 必须清除标志，否则下次会残留`,
    benchCheck:
      '排查偶发复位必用示波器“Normal 单次/常规触发”而非 Auto 触发：把触发电平设在 2.95V（针对 3.3V 轨）下降沿，触发一次就定格拍下电源塌陷瞬间波形，铁证如山。',
    hwVsSw: {
      hwSide: '触发抓到电源跌落坑、NRST 毛刺、信号过冲振铃、或热关断（BORRSTF 置位 / 引脚根部波形异常）。',
      swSide: '电源与引脚波形完全干净达标，但出现 IWDGRSTF 复位、寄存器未按手册解锁顺序写、或中断标志未清导致死循环。',
    },
  },
  {
    id: 'bringup-10',
    group: '软硬联调定界',
    badge: '极速工作流',
    title: '硬件工程师 15 分钟写完 Bring-up 固件：CubeMX + AI 工作流',
    whenToUse: '自己画完板子或手头需要写一小段验证程序，不想从零背几百个 HAL 库 API，用最短路径把板子测通。',
    plainDecode: [
      '第 1 步（只花 3 分钟）：打开 STM32CubeMX 选芯片型号 → SYS 里把 Debug 选成 Serial Wire（极其重要！不选下次烧录会锁死 SWD！）→ RCC 先选内部 HSI 跑通再切外部 HSE → 把你要测的 GPIO/UART/I2C/SPI 引脚点亮命名 → Generate Code 生成工程。',
      '第 2 步（把脏活交给 AI）：把你原理图上的引脚分配表、外挂芯片型号、要测的功能直接按下面模板发给 AI，让它只输出一段放进 main.c 里 /* USER CODE BEGIN */ 区域的阻塞式轮询测试代码（千万强调“不要用 RTOS、不要用复杂 DMA/状态机、只用最简单 HAL 阻塞 API”）。',
      '第 3 步（编译烧录看串口）：只改 USER CODE BEGIN/END 之间的代码，这样以后在 CubeMX 里改引脚重新生成工程，你写的测板代码不会被覆盖！',
      '第 4 步（逐模块解耦验证）：永远遵循“先点灯 → 再串口 → 再 I2C/SPI 扫 ID → 最后测功率驱动与 ADC”的顺序，一次只验证一个模块，绝不把 10 个功能堆一起上电。',
    ],
    codeTitle: '直接复制给 AI 的「硬件测板代码生成万能 Prompt」',
    code: `我是一名硬件工程师，正在做新板 Bring-up 硬件验证。
MCU 型号：STM32F103C8T6（已用 STM32CubeMX 生成 HAL 工程，系统时钟 72MHz）
需要测试的硬件接口：
1. LED_RUN = PC13（低电平点亮）
2. PWR_EN = PB0（高电平使能后级 12V Buck）
3. UART1（PA9/PA10，115200 8N1）用于打印测试结果
4. I2C1（PB6/PB7，4.7k上拉）挂载了 INA226（7位地址 0x40）

要求：
- 严禁使用 RTOS、DMA 或复杂回调，只写最简单的阻塞式 HAL 代码；
- 给出可直接放进 main.c 的 USER CODE 区域的代码；
- 每行加简短中文注释，并告诉我对应的万用表/示波器验证点。`,
    benchCheck:
      '每次只启用一段测试代码，结合串口打印 + 万用表/示波器打勾确认；全部基础外设自测通过后，把这份最小 Bring-up 工程打包发给软件同事，既证明硬件 100% 没毛病，又能帮软件省掉一半踩坑时间！',
    hwVsSw: {
      hwSide: '最简单的阻塞轮询自测代码（低速 100kHz I2C / 1MHz SPI）都跑不通且引脚无硬件响应 → 优先查板子焊接、电源、时钟、封装引脚顺序。',
      swSide: '最小 Bring-up 固件 100% 跑通，换上正式业务固件才出问题 → 问题 100% 锁定在业务软件层（任务调度、DMA、堆栈或逻辑 Bug）。',
    },
  },
];
