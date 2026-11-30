package com.nailong.mentalhealth.service;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 小暖助手的本地对话引擎。
 *
 * 没有接外部大模型，用「关键词识别 + 共情话术模板」实现可离线运行的情绪陪伴：
 * 识别情绪、给出风险等级、返回安抚与行动建议。后续接真实 LLM 时，
 * 只需替换 respond() 里的话术，reply + analysis 的返回结构保持不变。
 *
 * 第二版加了「情绪记忆」：调用方把 UserStateService 生成的状态快照传进来，
 * 引擎会在回复开头补一句「记得你最近怎么样」的引子，并把引用到的历史
 * 放进 memoryNotes，前端据此标注这条回复参考了哪些记录。
 */
@Component
public class ChatEngine {

    public record Reply(String reply, Map<String, Object> analysis, List<String> memoryNotes) {
    }

    /** 记忆引子：text 为 null 表示这次不引用历史，notes 是给前端看的依据 */
    private record Memory(String text, List<String> notes) {
        static final Memory NONE = new Memory(null, List.of());
    }

    private static final List<String> CRISIS = List.of(
            "自杀", "不想活", "活不下去", "轻生", "结束生命", "想死", "死了算了",
            "伤害自己", "自残", "绝望", "没有意义");

    private static final List<String> ANXIOUS = List.of(
            "焦虑", "紧张", "害怕", "担心", "心慌", "压力", "失眠", "睡不着",
            "考试", "恐惧", "不安", "慌", "怎么办");

    private static final List<String> SAD = List.of(
            "难过", "伤心", "哭", "失恋", "分手", "孤独", "低落", "沮丧",
            "委屈", "失望", "崩溃", "难受", "emo");

    private static final List<String> ANGRY = List.of(
            "生气", "愤怒", "吵架", "讨厌", "气死", "烦死", "火大", "不公平", "憋屈");

    private static final List<String> TIRED = List.of(
            "累", "疲惫", "好困", "熬夜", "没力气", "撑不住", "不想动", "加班");

    private static final List<String> HAPPY = List.of(
            "开心", "高兴", "快乐", "幸福", "喜欢", "期待", "成功", "顺利",
            "兴奋", "好消息", "通过", "考上", "谢谢");

    public Reply respond(String content, int turn) {
        return respond(content, turn, Map.of());
    }

    /**
     * 带情绪记忆的回复。state 来自 UserStateService.snapshot()，
     * 为空或没有历史时行为和纯关键词版本完全一致。
     */
    public Reply respond(String content, int turn, Map<String, Object> state) {
        Reply base = analyze(content, turn);
        Memory memory = remember(base.analysis(), state);
        if (memory.text() == null) {
            return new Reply(base.reply(), base.analysis(), memory.notes());
        }
        return new Reply(memory.text() + "\n\n" + base.reply(), base.analysis(), memory.notes());
    }

    /** 空会话页的开场白：有历史就顺着历史说，没有就常规自我介绍 */
    public String welcome(Map<String, Object> state) {
        if (state == null || !Boolean.TRUE.equals(state.get("hasHistory"))) {
            return "你好呀，我是奶龙的小暖助手。可以聊今天的心情、学习压力、人际关系，或者任何想不通的事。\n"
                    + "现在感觉怎么样？用一个词形容就好。";
        }

        StringBuilder sb = new StringBuilder(intOf(state.get("daysAgo"), 0) > 30 ? "好久不见。" : "又见面啦。");
        sb.append(strOf(state.get("summary"), "奶龙还记得你呢。"));

        int streak = intOf(state.get("negativeStreak"), 0);
        int risk = intOf(state.get("riskLevel"), 0);
        List<String> triggers = strings(state.get("topTriggers"));

        if (risk >= 3) {
            sb.append("\n上次你提到的话，奶龙一直放在心上。如果现在还是很难受，请一定让身边信任的人知道，也可以拨打 12356。");
        } else if (streak >= 2) {
            sb.append("\n不用急着振作，先说说今天此刻最真实的感觉就好。");
        } else if (!triggers.isEmpty()) {
            sb.append("\n你最近常提到「").append(String.join("」「", triggers)).append("」，今天有变化吗？");
        } else {
            sb.append("\n今天想从哪儿说起？");
        }
        return sb.toString();
    }

    /* ---------------- 情绪记忆 ---------------- */

    /**
     * 根据历史状态决定开头加不加「我记得」。
     * 只挑一条最相关的说，避免一次堆三四个回忆把回复压得喘不过气。
     * 危机场景不加任何铺垫，安全提示必须是第一句。
     */
    private Memory remember(Map<String, Object> analysis, Map<String, Object> state) {
        if (state == null || !Boolean.TRUE.equals(state.get("hasHistory"))) {
            return Memory.NONE;
        }
        if (intOf(analysis.get("riskLevel"), 0) >= 3) {
            return Memory.NONE;
        }

        String label = strOf(analysis.get("label"), "");
        Map<String, Object> latest = mapOf(state.get("latest"));
        String lastLabel = strOf(latest.get("label"), "");
        int daysAgo = intOf(state.get("daysAgo"), -1);
        int streak = intOf(state.get("negativeStreak"), 0);
        String trend = strOf(state.get("trend"), "unknown");

        if (daysAgo > 30) {
            return new Memory(
                    "好久不见。距离你上次和奶龙聊天已经 " + daysAgo + " 天了，那次你说的是「" + lastLabel + "」。最近过得怎么样？",
                    List.of("距上次记录 " + daysAgo + " 天"));
        }
        if (streak >= 3) {
            return new Memory(
                    "奶龙翻了翻你最近 " + streak + " 天的记录，情绪一直偏低。这不是你矫情，是真的撑了很久了。",
                    List.of("连续 " + streak + " 天情绪偏低"));
        }
        if (!lastLabel.isEmpty() && lastLabel.equals(label) && daysAgo <= 3) {
            return new Memory(
                    "上次你也说到「" + label + "」，它今天还在吗？",
                    List.of("上次（" + (daysAgo <= 0 ? "今天" : daysAgo + " 天前") + "）也是「" + label + "」"));
        }
        if ("worsening".equals(trend)) {
            return new Memory(
                    "比起前几天，这几天你的情绪一直在往下走，奶龙有点担心你。",
                    List.of("最近 3 次记录呈下降趋势"));
        }
        if ("improving".equals(trend)) {
            return new Memory(
                    "比起前几天的记录，你这两天在慢慢变好，这很不容易。",
                    List.of("最近 3 次记录有所回升"));
        }
        return Memory.NONE;
    }

    /** 真正的情绪识别与话术生成（原 respond 的逻辑） */
    private Reply analyze(String content, int turn) {
        List<String> keywords = new ArrayList<>();

        if (matched(content, CRISIS, keywords)) {
            return build("危机", "😔", "危机", 85, true, 3,
                    "你现在的状态让奶龙很担心，请立刻让身边的人知道",
                    "你不是一个人，现在最重要的是保证自己的安全。请马上联系身边信任的人陪着你，并拨打 12356 全国心理援助热线（24 小时），情况紧急请直接拨打 120 / 110。",
                    List.of("找一个信任的人陪在身边", "拨打 12356 心理援助热线", "远离可能伤害自己的物品", "必要时前往医院急诊"),
                    crisisReply(), keywords);
        }
        if (matched(content, ANXIOUS, keywords)) {
            return build("焦虑", "😟", "焦虑", 38, true, 1,
                    "情绪有些紧绷，需要一点放松",
                    "听起来你现在有些紧张，奶龙陪你慢慢来。试试 4-7-8 呼吸：吸气 4 秒、屏住 7 秒、呼气 8 秒，重复 4 次。也可以把担心的事写下来，一件一件看。",
                    List.of("做 4-7-8 深呼吸", "把担心的事情写下来", "拆成今天能完成的一小步", "睡前少看手机"),
                    anxiousReply(), keywords);
        }
        if (matched(content, SAD, keywords)) {
            return build("悲伤", "😢", "悲伤", 35, true, 1,
                    "情绪低落，需要被倾听和陪伴",
                    "抱抱你。难过的时候不用急着振作，允许自己先难过一会儿。愿意和奶龙多说说发生了什么吗？说出来本身就会轻一点。",
                    List.of("找一个安全的地方哭一会儿", "和信任的人聊聊", "写三行今天的心情", "做一件让自己舒服的小事"),
                    sadReply(), keywords);
        }
        if (matched(content, ANGRY, keywords)) {
            return build("愤怒", "😠", "愤怒", 32, true, 1,
                    "情绪比较激动，先降温再处理问题",
                    "生气是很正常的反应，说明这件事对你很重要。先离开让你上火的场景十分钟，喝口水、走一走，等身体冷静下来再决定怎么回应。",
                    List.of("离开现场十分钟", "把想说的话先写下来", "用「我感到…因为…」表达", "避免在气头上做决定"),
                    angryReply(), keywords);
        }
        if (matched(content, TIRED, keywords)) {
            return build("疲惫", "😴", "疲惫", 40, true, 1,
                    "精力不足，需要休息和恢复",
                    "辛苦啦，你已经撑了很久了。今天能不能给自己留出半小时，什么都不做？哪怕只是洗个热水澡、早点关灯睡觉，都是在照顾自己。",
                    List.of("今晚提前 30 分钟睡觉", "安排一次真正的休息", "把任务按优先级减半", "补充水分和一顿热饭"),
                    tiredReply(), keywords);
        }
        if (matched(content, HAPPY, keywords)) {
            return build("开心", "😊", "开心", 72, false, 0,
                    "情绪状态很好，继续保持",
                    "看到你这么开心，奶龙的尾巴都要摇起来啦！把这份好心情记下来吧，等哪天低落的时候翻出来看看，会很有力量。",
                    List.of("记录今天的好事", "和身边的人分享", "给自己一个小奖励", "保持规律作息"),
                    happyReply(), keywords);
        }
        return build("平静", "🐲", "平静", 50, false, 0,
                "情绪平稳，适合梳理和规划",
                turn <= 1
                        ? "我在听。今天过得怎么样？想聊学习、关系、心情，还是只是想找个人说说话，都可以。"
                        : "嗯，我听着呢。可以再具体说说当时发生了什么吗？你的感受比事情本身更重要。",
                List.of("说说今天最在意的一件事", "给情绪打个分（1-10）", "做一次深呼吸", "睡前回顾三件小事"),
                neutralReply(turn), keywords);
    }

    /* ---------------- 话术 ---------------- */

    private String crisisReply() {
        return "看到你说出这样的话，奶龙真的很担心你。你现在承受的痛苦一定很重，但你值得被帮助。\n\n"
                + "请现在就做一件事：联系一个你信任的人，让 TA 陪在你身边；然后拨打 **12356** 全国心理援助热线（24 小时免费），"
                + "如果身边有危险物品，先请别人帮你收起来。\n\n"
                + "如果你愿意，可以告诉奶龙你现在在哪里、身边有没有人，我会一直在这里陪你说话。";
    }

    private String anxiousReply() {
        return "先别急着把所有事都解决掉。焦虑通常是大脑在提醒「这件事很重要」，不是你没用。\n\n"
                + "现在试试：双脚踩实地面，慢慢吸气 4 秒、屏住 7 秒、呼气 8 秒，重复 4 次。"
                + "然后告诉我，最让你睡不着的那个念头是什么？我们只处理这一件。";
    }

    private String sadReply() {
        return "听起来这段时间真的很难熬，你已经很努力了。难过不需要立刻好起来，奶龙会在这里听你说。\n\n"
                + "如果愿意，可以从「发生了什么」和「你当时最希望有人对你说什么」这两件事里挑一件告诉我。"
                + "如果不想说话，去喝杯温水、抱抱自己，也算今天的进步。";
    }

    private String angryReply() {
        return "这确实很让人上火。先不用压着情绪，也不用急着讲道理。\n\n"
                + "等心跳慢下来之后，可以试试这样表达：「我感到……，因为……，我希望……」。"
                + "如果你愿意，把整个经过讲给奶龙听，我陪你一起捋一捋。";
    }

    private String tiredReply() {
        return "累了就是累了，不用再逼自己撑一下。\n\n"
                + "今天的任务里，有哪一件其实可以明天再做？把它划掉。"
                + "如果方便，现在就去接杯水、伸个懒腰。你不需要一直高效，休息也是正事。";
    }

    private String happyReply() {
        return "太好了！奶龙隔着屏幕都能感受到你的开心。\n\n"
                + "愿意和我多说说吗？是什么事让你这么高兴？把细节讲出来，快乐会变得更具体，也更容易被记住。";
    }

    private String neutralReply(int turn) {
        if (turn <= 1) {
            return "你好呀，我是奶龙的小暖助手。你可以和我聊今天的心情、人际关系、学习压力，或者任何想不通的事。\n\n"
                    + "现在感觉怎么样？用一个词形容就好。";
        }
        return "嗯，我在认真听。很多时候，把心里的东西说出来，重量就会轻一点。\n\n"
                + "如果不知道从哪说起，可以先告诉我：这件事让你最难受的点是什么？";
    }

    /* ---------------- 工具 ---------------- */

    private boolean matched(String content, List<String> words, List<String> keywords) {
        boolean found = false;
        for (String w : words) {
            if (content.contains(w)) {
                found = true;
                if (!keywords.contains(w)) {
                    keywords.add(w);
                }
            }
        }
        return found;
    }

    private Reply build(String label, String icon, String primary, int score, boolean negative,
                        int risk, String riskDescription, String suggestion,
                        List<String> improvements, String reply, List<String> keywords) {
        Map<String, Object> analysis = new LinkedHashMap<>();
        analysis.put("icon", icon);
        analysis.put("label", label);
        analysis.put("primaryEmotion", primary);
        analysis.put("emotionScore", score);
        analysis.put("isNegative", negative);
        analysis.put("riskLevel", risk);
        analysis.put("riskDescription", riskDescription);
        analysis.put("suggestion", suggestion);
        analysis.put("improvementSuggestions", improvements);
        analysis.put("keywords", keywords);
        analysis.put("timestamp", System.currentTimeMillis());
        return new Reply(reply, analysis, List.of());
    }

    /* ---------------- 状态字典读取 ---------------- */

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapOf(Object value) {
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    private static int intOf(Object value, int fallback) {
        if (value instanceof Number n) {
            return n.intValue();
        }
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    private static String strOf(Object value, String fallback) {
        return value == null || String.valueOf(value).isBlank() ? fallback : String.valueOf(value);
    }

    private static List<String> strings(Object value) {
        if (!(value instanceof List<?> list)) {
            return List.of();
        }
        List<String> result = new ArrayList<>();
        for (Object item : list) {
            if (item != null && !String.valueOf(item).isBlank()) {
                result.add(String.valueOf(item));
            }
        }
        return result;
    }
}
