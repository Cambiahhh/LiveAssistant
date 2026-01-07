
import { Scenario } from "../types";

// 使用智谱 GLM-4-Flash (兼容 OpenAI 接口格式)
// API Key 需在环境变量中配置为智谱的 Key
const API_KEY = process.env.API_KEY;
const API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions";

export const generateAudienceReaction = async (
  spokenText: string, 
  scenario: Scenario,
  positivityLevel: number // 0 to 100
): Promise<{ comments: Array<{ username: string; content: string; isGift: boolean; giftName?: string; sentiment?: string }> }> => {
  
  if (!spokenText || spokenText.trim().length < 1) {
    return { comments: [] };
  }

  // Define context per scenario
  let scenarioContext = "";
  switch (scenario) {
    case Scenario.ECOMMERCE:
      scenarioContext = "Scenario: Live Shopping/E-commerce (带货). Audience cares about: Price, Quality, Shipping, Discounts.";
      break;
    case Scenario.TALENT:
      scenarioContext = "Scenario: Talent Show. Audience cares about: Skill, song requests, appearance, cheering.";
      break;
    case Scenario.GAMING:
      scenarioContext = "Scenario: Gaming. Audience cares about: Gameplay skill, mechanics, funny moments.";
      break;
    case Scenario.CHATTING:
    default:
      scenarioContext = "Scenario: Casual Chat. Audience cares about: Personal stories, jokes, daily life.";
      break;
  }

  // Determine Persona Mix based on Positivity Level
  let moodInstruction = "";
  if (positivityLevel > 80) {
    moodInstruction = "Current Mood: EXTREMELY POSITIVE. 90% Fans (praise, gifts, agreement), 10% Curious. No Haters.";
  } else if (positivityLevel > 60) {
    moodInstruction = "Current Mood: POSITIVE. 70% Fans, 20% Curious, 10% Trolls.";
  } else if (positivityLevel < 20) {
    moodInstruction = "Current Mood: TOXIC/NEGATIVE. 80% Haters/Trolls (criticism, sarcasm, complaining), 20% Neutral.";
  } else if (positivityLevel < 40) {
    moodInstruction = "Current Mood: SKEPTICAL. 60% Critical/Doubting, 40% Neutral/Curious.";
  } else {
    moodInstruction = "Current Mood: BALANCED. Mix of Fans, Curious viewers, and some Haters.";
  }

  const systemPrompt = `
    You are the engine for a Douyin (TikTok China) Live Stream Simulator.
    ${scenarioContext}
    
    **${moodInstruction}**

    Task: Generate 4 to 8 realistic, short, real-time audience comments (danmaku) in Chinese based on what the streamer says.
    
    Guidelines:
    1. **Style**: Use Douyin slang. Keep it short (2-15 chars mostly).
    2. **Reactivity**: Comments MUST react directly to the input.
    3. **Gifts**: If mood is positive, approx 20% chance of gifts. If negative, 0% gifts.
    
    **OUTPUT FORMAT**:
    You MUST return ONLY a valid JSON object. Do not include markdown code blocks.
    Structure:
    {
      "comments": [
        { 
          "username": "string", 
          "content": "string", 
          "isGift": boolean, 
          "giftName": "string" (optional), 
          "sentiment": "positive" | "negative" | "neutral" | "excited" 
        }
      ]
    }
  `;

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: "glm-4.6v-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `The Streamer said: "${spokenText}"` }
        ],
        temperature: 0.75,
        top_p: 0.8,
        stream: false
      })
    });

    if (!response.ok) {
        throw new Error(`Zhipu API Error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    let jsonContent = data.choices?.[0]?.message?.content || "";
    
    // Cleanup markdown code blocks if the model includes them
    jsonContent = jsonContent.replace(/```json/g, '').replace(/```/g, '').trim();

    const parsed = JSON.parse(jsonContent);
    return parsed.comments ? parsed : { comments: [] };

  } catch (error) {
    console.error("Zhipu/GLM API Error:", error);
    return { comments: [] };
  }
};
