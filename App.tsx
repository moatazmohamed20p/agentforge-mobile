import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { chatCompletion, type ChatMessage } from "./src/api";

type Tab = "home" | "chat" | "agents" | "settings";
type Agent = { id: string; name: string; description: string; prompt: string };

const presets = [
  { label: "Qwen 2.5", model: "qwen2.5:7b", command: "ollama run qwen2.5:7b" },
  { label: "DeepSeek R1", model: "deepseek-r1:7b", command: "ollama run deepseek-r1:7b" },
  { label: "Qwen Coder", model: "qwen2.5-coder:7b", command: "ollama run qwen2.5-coder:7b" },
];

const initialAgents: Agent[] = [
  { id: "general", name: "المساعد العام", description: "محادثة وتحليل باللغة العربية", prompt: "أنت مساعد ذكي وعملي. أجب بالعربية بوضوح واختصار." },
  { id: "builder", name: "مهندس المنتج", description: "خطط المنتجات والـ workflows", prompt: "أنت مهندس منتجات خبير. اقترح خطوات عملية ونظم الإجابة بعناوين واضحة." },
];

const storageKeys = { url: "agentforge.local.url", model: "agentforge.local.model" };

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [agents, setAgents] = useState(initialAgents);
  const [selectedAgent, setSelectedAgent] = useState(initialAgents[0]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [composer, setComposer] = useState("");
  const [baseUrl, setBaseUrl] = useState(process.env.EXPO_PUBLIC_LOCAL_MODEL_URL || "http://192.168.1.10:11434/v1");
  const [model, setModel] = useState("qwen2.5:7b");
  const [providerKey, setProviderKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("غير متصل");

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(storageKeys.url), AsyncStorage.getItem(storageKeys.model)]).then(([url, savedModel]) => {
      if (url) setBaseUrl(url);
      if (savedModel) setModel(savedModel);
    });
  }, []);

  const saveSettings = async () => {
    await AsyncStorage.multiSet([[storageKeys.url, baseUrl], [storageKeys.model, model]]);
    setStatus("تم حفظ الإعدادات");
  };

  const sendMessage = async () => {
    const text = composer.trim();
    if (!text || busy) return;
    const nextMessages = [...messages, { role: "user" as const, content: text }];
    setMessages(nextMessages);
    setComposer("");
    setBusy(true);
    setStatus("النموذج يعمل...");
    try {
      const output = await chatCompletion({ baseUrl, model, apiKey: providerKey, messages: [{ role: "system", content: selectedAgent.prompt }, ...nextMessages] });
      setMessages([...nextMessages, { role: "assistant", content: output }]);
      setStatus("متصل");
    } catch (error) {
      setMessages([...nextMessages, { role: "assistant", content: `تعذر الاتصال بالنموذج.\n\n${error instanceof Error ? error.message : "تحقق من Base URL وOllama."}` }]);
      setStatus("تحقق من الاتصال");
    } finally {
      setBusy(false);
    }
  };

  const screenTitle = useMemo(() => ({ home: "مركز التحكم", chat: "المحادثة", agents: "الـ Agents", settings: "النموذج المحلي" }[tab]), [tab]);

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="light" />
    <View style={styles.header}><View><Text style={styles.logo}>✦ AgentForge</Text><Text style={styles.subtitle}>{screenTitle}</Text></View><View style={styles.connection}><View style={[styles.dot, status === "متصل" ? styles.dotOn : styles.dotOff]} /><Text style={styles.connectionText}>{status}</Text></View></View>
    <View style={styles.body}>
      {tab === "home" && <HomeScreen agents={agents} model={model} onChat={() => setTab("chat")} onSettings={() => setTab("settings")} />}
      {tab === "chat" && <ChatScreen messages={messages} composer={composer} setComposer={setComposer} sendMessage={sendMessage} busy={busy} agent={selectedAgent} />}
      {tab === "agents" && <AgentsScreen agents={agents} selected={selectedAgent} onSelect={agent => { setSelectedAgent(agent); setTab("chat"); }} />}
      {tab === "settings" && <SettingsScreen baseUrl={baseUrl} setBaseUrl={setBaseUrl} model={model} setModel={setModel} providerKey={providerKey} setProviderKey={setProviderKey} saveSettings={saveSettings} />}
    </View>
    <View style={styles.nav}>{([ ["home", "⌂", "الرئيسية"], ["chat", "◌", "محادثة"], ["agents", "✦", "Agents"], ["settings", "⚙", "إعدادات"] ] as const).map(([id, icon, label]) => <Pressable key={id} style={styles.navItem} onPress={() => setTab(id)}><Text style={[styles.navIcon, tab === id && styles.navActive]}>{icon}</Text><Text style={[styles.navLabel, tab === id && styles.navActive]}>{label}</Text></Pressable>)}</View>
  </SafeAreaView>;
}

function HomeScreen({ agents, model, onChat, onSettings }: { agents: Agent[]; model: string; onChat: () => void; onSettings: () => void }) {
  return <ScrollView contentContainerStyle={styles.scroll}>
    <View style={styles.hero}><Text style={styles.kicker}>LOCAL AI WORKSPACE</Text><Text style={styles.heroTitle}>ابنِ أفكارك مع{`\n`}<Text style={styles.purple}>Agents محلية</Text></Text><Text style={styles.heroText}>شغّل Qwen وDeepSeek من جهازك، واحتفظ ببياناتك داخل بيئتك.</Text><Pressable style={styles.primaryButton} onPress={onChat}><Text style={styles.primaryText}>ابدأ محادثة →</Text></Pressable></View>
    <View style={styles.statRow}><Stat value={String(agents.length)} label="Agents" /><Stat value="0" label="مهام اليوم" /><Stat value={model.split(":")[0]} label="النموذج" /></View>
    <View style={styles.sectionTitle}><Text style={styles.sectionHeading}>ابدأ بسرعة</Text><Pressable onPress={onSettings}><Text style={styles.link}>إعداد النموذج</Text></Pressable></View>
    <View style={styles.quickCard}><Text style={styles.quickEmoji}>◉</Text><View style={styles.quickCopy}><Text style={styles.quickTitle}>اربط Ollama من إعدادات الموبايل</Text><Text style={styles.quickText}>استخدم IP جهاز الكمبيوتر بدل localhost، مثل 192.168.1.10:11434.</Text></View></View>
    <Text style={styles.sectionHeading}>Agents الجاهزة</Text>{agents.map(agent => <View style={styles.agentRow} key={agent.id}><View style={styles.agentIcon}><Text>✦</Text></View><View style={styles.agentCopy}><Text style={styles.agentName}>{agent.name}</Text><Text style={styles.agentDesc}>{agent.description}</Text></View><Text style={styles.ready}>جاهز</Text></View>)}
  </ScrollView>;
}

function Stat({ value, label }: { value: string; label: string }) { return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }

function ChatScreen({ messages, composer, setComposer, sendMessage, busy, agent }: { messages: ChatMessage[]; composer: string; setComposer: (v: string) => void; sendMessage: () => void; busy: boolean; agent: Agent }) {
  return <KeyboardAvoidingView style={styles.chat} behavior={Platform.OS === "ios" ? "padding" : undefined}><View style={styles.agentBar}><View style={styles.agentIcon}><Text>✦</Text></View><View><Text style={styles.agentName}>{agent.name}</Text><Text style={styles.agentDesc}>يعمل بالنموذج المحلي</Text></View></View><ScrollView style={styles.messages} contentContainerStyle={styles.messageContent}>{messages.length === 0 && <View style={styles.chatEmpty}><Text style={styles.bigSpark}>✦</Text><Text style={styles.emptyTitle}>جاهز لمهمتك</Text><Text style={styles.emptyText}>اكتب أي سؤال أو مهمة وسأرسلها إلى {""}{agent.name}.</Text></View>}{messages.map((message, index) => <View key={`${message.role}-${index}`} style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}><Text style={styles.bubbleRole}>{message.role === "user" ? "أنت" : "AgentForge"}</Text><Text style={message.role === "user" ? styles.userText : styles.assistantText}>{message.content}</Text></View>)}</ScrollView><View style={styles.composer}><TextInput value={composer} onChangeText={setComposer} placeholder="اكتب مهمة للـ Agent..." placeholderTextColor="#9AA4B2" style={styles.composerInput} multiline /><Pressable style={styles.sendButton} onPress={sendMessage} disabled={busy}><Text style={styles.sendText}>{busy ? "…" : "↑"}</Text></Pressable></View></KeyboardAvoidingView>;
}

function AgentsScreen({ agents, selected, onSelect }: { agents: Agent[]; selected: Agent; onSelect: (agent: Agent) => void }) { return <ScrollView contentContainerStyle={styles.scroll}><Text style={styles.pageTitle}>اختر الـ Agent</Text><Text style={styles.pageText}>كل Agent له تعليمات مختلفة، ويمكنك تغيير النموذج من الإعدادات.</Text>{agents.map(agent => <Pressable key={agent.id} style={[styles.agentLarge, selected.id === agent.id && styles.agentSelected]} onPress={() => onSelect(agent)}><View style={styles.agentIconLarge}><Text>✦</Text></View><View style={styles.agentCopy}><Text style={styles.agentName}>{agent.name}</Text><Text style={styles.agentDesc}>{agent.description}</Text></View><Text style={styles.chevron}>‹</Text></Pressable>)}</ScrollView>; }

function SettingsScreen({ baseUrl, setBaseUrl, model, setModel, providerKey, setProviderKey, saveSettings }: { baseUrl: string; setBaseUrl: (v: string) => void; model: string; setModel: (v: string) => void; providerKey: string; setProviderKey: (v: string) => void; saveSettings: () => void }) { return <ScrollView contentContainerStyle={styles.scroll}><Text style={styles.pageTitle}>النموذج المحلي</Text><Text style={styles.pageText}>اربط Ollama أو أي مزود OpenAI-compatible يمكن للهاتف الوصول إليه.</Text><Text style={styles.label}>نماذج جاهزة</Text>{presets.map(preset => <Pressable key={preset.model} style={[styles.preset, model === preset.model && styles.presetSelected]} onPress={() => setModel(preset.model)}><View><Text style={styles.presetName}>{preset.label}</Text><Text style={styles.presetModel}>{preset.model}</Text></View><Text style={styles.radio}>{model === preset.model ? "●" : "○"}</Text></Pressable>)}<Text style={styles.label}>Base URL</Text><TextInput value={baseUrl} onChangeText={setBaseUrl} autoCapitalize="none" autoCorrect={false} style={styles.input} placeholder="http://192.168.1.10:11434/v1" placeholderTextColor="#9AA4B2" /><Text style={styles.label}>API Key اختياري</Text><TextInput value={providerKey} onChangeText={setProviderKey} autoCapitalize="none" secureTextEntry style={styles.input} placeholder="اتركه فارغًا مع Ollama" placeholderTextColor="#9AA4B2" /><View style={styles.tip}><Text style={styles.tipTitle}>مهم للهاتف</Text><Text style={styles.tipText}>لا تستخدم localhost. شغّل Ollama على الكمبيوتر بعنوان 0.0.0.0 ثم استخدم IP الجهاز على نفس شبكة Wi‑Fi.</Text></View><Pressable style={styles.primaryButton} onPress={saveSettings}><Text style={styles.primaryText}>حفظ الإعدادات</Text></Pressable></ScrollView>; }

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7F9FC" }, header: { height: 78, paddingHorizontal: 20, paddingTop: 18, backgroundColor: "#0E1523", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, logo: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" }, subtitle: { color: "#8995AA", fontSize: 11, marginTop: 3 }, connection: { flexDirection: "row", alignItems: "center", gap: 6 }, connectionText: { color: "#C1CAD8", fontSize: 10 }, dot: { width: 7, height: 7, borderRadius: 5 }, dotOn: { backgroundColor: "#49D69F" }, dotOff: { backgroundColor: "#8A96A8" }, body: { flex: 1 }, scroll: { padding: 18, paddingBottom: 30 }, hero: { backgroundColor: "#202B43", borderRadius: 22, padding: 22, marginBottom: 14 }, kicker: { color: "#A89BFF", fontSize: 9, letterSpacing: 1.4, fontWeight: "800" }, heroTitle: { color: "#FFFFFF", fontSize: 29, lineHeight: 36, fontWeight: "800", marginTop: 13 }, purple: { color: "#A89BFF" }, heroText: { color: "#B5C0D1", fontSize: 12, lineHeight: 20, marginTop: 9 }, primaryButton: { backgroundColor: "#7357FF", borderRadius: 10, paddingVertical: 13, paddingHorizontal: 17, alignItems: "center", marginTop: 18 }, primaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 }, statRow: { flexDirection: "row", gap: 9, marginBottom: 22 }, stat: { flex: 1, backgroundColor: "#FFFFFF", borderColor: "#E7EBF1", borderWidth: 1, borderRadius: 13, padding: 12 }, statValue: { color: "#1C2635", fontSize: 17, fontWeight: "800" }, statLabel: { color: "#8A96A6", fontSize: 9, marginTop: 4 }, sectionTitle: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }, sectionHeading: { color: "#1D2737", fontSize: 16, fontWeight: "800", marginBottom: 10 }, link: { color: "#7357FF", fontSize: 10, fontWeight: "700" }, quickCard: { flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7EBF1", borderRadius: 14, padding: 14, marginBottom: 22 }, quickEmoji: { color: "#7357FF", fontSize: 26 }, quickCopy: { flex: 1 }, quickTitle: { color: "#273244", fontSize: 12, fontWeight: "700" }, quickText: { color: "#8A96A6", fontSize: 10, lineHeight: 16, marginTop: 4 }, agentRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: "#EDF0F4" }, agentIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#EFECFF", alignItems: "center", justifyContent: "center" }, agentIconLarge: { width: 44, height: 44, borderRadius: 13, backgroundColor: "#EFECFF", alignItems: "center", justifyContent: "center" }, agentCopy: { flex: 1 }, agentName: { color: "#273244", fontSize: 12, fontWeight: "700" }, agentDesc: { color: "#8F9AA9", fontSize: 10, marginTop: 3 }, ready: { color: "#1CA47B", fontSize: 9 }, pageTitle: { color: "#1D2737", fontSize: 24, fontWeight: "800", marginBottom: 7 }, pageText: { color: "#8793A2", fontSize: 11, lineHeight: 18, marginBottom: 19 }, agentLarge: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7EBF1", borderRadius: 14, padding: 14, marginBottom: 10 }, agentSelected: { borderColor: "#A89BFF", backgroundColor: "#FBFAFF" }, chevron: { color: "#9AA4B2", fontSize: 23 }, chat: { flex: 1 }, agentBar: { backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#E7EBF1", padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }, messages: { flex: 1 }, messageContent: { padding: 17, paddingBottom: 30 }, chatEmpty: { flex: 1, minHeight: 350, justifyContent: "center", alignItems: "center", paddingHorizontal: 35 }, bigSpark: { color: "#8068F6", fontSize: 38, marginBottom: 12 }, emptyTitle: { color: "#273244", fontSize: 20, fontWeight: "800" }, emptyText: { color: "#8B96A5", fontSize: 11, textAlign: "center", lineHeight: 18, marginTop: 7 }, bubble: { maxWidth: "86%", borderRadius: 13, padding: 11, marginBottom: 13 }, userBubble: { alignSelf: "flex-end", backgroundColor: "#7357FF", borderTopRightRadius: 4 }, assistantBubble: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7EBF1", borderTopLeftRadius: 4 }, bubbleRole: { fontSize: 9, opacity: .65, marginBottom: 5 }, userText: { color: "#FFFFFF", fontSize: 12, lineHeight: 19 }, assistantText: { color: "#344054", fontSize: 12, lineHeight: 19 }, composer: { backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E7EBF1", padding: 10, flexDirection: "row", gap: 8, alignItems: "flex-end" }, composerInput: { flex: 1, minHeight: 42, maxHeight: 100, backgroundColor: "#F6F8FB", borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, color: "#273244", fontSize: 12 }, sendButton: { width: 40, height: 40, borderRadius: 11, backgroundColor: "#7357FF", justifyContent: "center", alignItems: "center" }, sendText: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" }, label: { color: "#596579", fontSize: 11, fontWeight: "700", marginBottom: 7, marginTop: 11 }, preset: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7EBF1", borderRadius: 12, padding: 13, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }, presetSelected: { borderColor: "#A89BFF", backgroundColor: "#FBFAFF" }, presetName: { color: "#273244", fontWeight: "700", fontSize: 12 }, presetModel: { color: "#8E99A8", fontSize: 10, marginTop: 3 }, radio: { color: "#7357FF", fontSize: 19 }, input: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E1E6ED", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: "#273244", fontSize: 12 }, tip: { backgroundColor: "#EEF5FF", borderRadius: 11, padding: 12, marginTop: 16 }, tipTitle: { color: "#3D70B5", fontSize: 11, fontWeight: "700" }, tipText: { color: "#6C84A2", fontSize: 10, lineHeight: 16, marginTop: 4 }, nav: { height: 67, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E7EBF1", flexDirection: "row", justifyContent: "space-around", paddingTop: 8 }, navItem: { alignItems: "center", gap: 3, minWidth: 62 }, navIcon: { color: "#9BA5B2", fontSize: 20 }, navLabel: { color: "#9BA5B2", fontSize: 9 }, navActive: { color: "#7357FF" }
});
