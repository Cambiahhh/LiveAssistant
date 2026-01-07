
import { Scenario } from "../types";

// Realistic Mock Usernames
const MOCK_USERNAMES = [
  "榜一大哥", "AAA建材老王", "小李爱吃肉", "Momo", "一只鱼", 
  "往事随风", "快乐小狗", "用户88291", "西瓜摊主", "熬夜冠军",
  "想去海边", "奶茶半糖", "CoCo", "是阿强啊", "美少女壮士",
  "暴富", "锦鲤", "没什么才艺", "专治不开心", "哆啦A梦"
];

const SILENCE_COMMENTS = [
  "卡了吗？",
  "主播人呢？",
  "怎么不说话了",
  "掉线了？",
  "换首歌听听",
  "。。。",
  "画面不动了？",
  "喝口水歇歇吧",
  "此时无声胜有声",
  "？？？"
];

const NEWBIE_COMMENTS = [
  "这是在播什么？",
  "刚进来，主播好",
  "这直播间多少人？",
  "主播是哪里人？",
  "关注了",
  "路过",
  "有人吗",
  "第一",
  "前排围观"
];

const SCENARIO_FILLERS: Record<Scenario, string[]> = {
  [Scenario.ECOMMERCE]: [
    "怎么买？",
    "有优惠券吗？",
    "上链接啊",
    "看着质量一般",
    "包邮吗？",
    "多少钱？",
    "能不能便宜点",
    "买了买了",
    "发什么快递",
    "客服不理人"
  ],
  [Scenario.TALENT]: [
    "唱个这就是爱",
    "跳得不错",
    "有点跑调",
    "再来一个",
    "BGM大一点",
    "66666",
    "才艺主播？",
    "点歌点歌",
    "爱了爱了",
    "换衣服"
  ],
  [Scenario.GAMING]: [
    "这操作下饭",
    "什么游戏？",
    "太菜了吧",
    "带粉吗？",
    "这波能赢",
    "队友太坑",
    "666",
    "看不懂",
    "有点卡",
    "牛逼"
  ],
  [Scenario.CHATTING]: [
    "主播多大了？",
    "聊聊感情",
    "以后常来",
    "背景音乐叫什么",
    "今天心情不错",
    "吃了吗",
    "这就是聊天直播间？",
    "哈哈哈",
    "无聊",
    "有点意思"
  ]
};

export const getMockComment = (
  scenario: Scenario, 
  isSilent: boolean, 
  lastCommentId: string
): { username: string, content: string, sentiment: 'neutral' | 'negative' | 'curious' } => {
  
  let pool: string[] = [];

  if (isSilent) {
    pool = Math.random() > 0.5 ? SILENCE_COMMENTS : SCENARIO_FILLERS[scenario];
  } else {
    pool = Math.random() > 0.7 ? NEWBIE_COMMENTS : SCENARIO_FILLERS[scenario];
  }

  const content = pool[Math.floor(Math.random() * pool.length)];
  const username = MOCK_USERNAMES[Math.floor(Math.random() * MOCK_USERNAMES.length)];

  let sentiment: 'neutral' | 'negative' | 'curious' = 'neutral';
  if (content.includes('？') || content.includes('?')) sentiment = 'curious';
  if (content.includes('菜') || content.includes('一般') || content.includes('卡')) sentiment = 'negative';

  return { username, content, sentiment };
};
