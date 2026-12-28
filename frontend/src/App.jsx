
import { useEffect, useRef, useState } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";

const SAMPLE_ORDERS = [
  { id: "ORD-101", name: "Priya Sharma", phone: "4321", product: "Vitamin C Serum 30ml" },
  { id: "ORD-102", name: "Rahul Verma", phone: "8890", product: "Hydrating Sunscreen SPF50" },
  { id: "ORD-103", name: "Ananya Patel", phone: "1177", product: "Green Tea Face Wash + Toner" },
  { id: "ORD-104", name: "Karan Mehta", phone: "5602", product: "Night Repair Cream" },
  { id: "ORD-105", name: "Sneha Iyer", phone: "7345", product: "Skincare Gift Box" },
  { id: "ORD-106", name: "Imran Khan", phone: "2468", product: "Rose Toner" },
];

const DEFAULT_SETTINGS = {
  speed: 1,
  tone: "Friendly",
  language: "Auto",
  responseLength: "Short",
  voice: "Default",
  instructions: "",
};

const NUMBER_WORDS = {
  zero: "0", oh: "0",
  one: "1", two: "2", three: "3", four: "4",
  five: "5", six: "6", seven: "7", eight: "8", nine: "9",
  शून्य: "0", एक: "1", दो: "2", तीन: "3", चार: "4",
  पांच: "5", पाँच: "5", छह: "6", सात: "7", आठ: "8", नौ: "9",
};

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function App() {
  const [activeTab, setActiveTab] = useState("Voice Agent");
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState("Checking...");
  const [callStatus, setCallStatus] = useState("Ready");
  const [isCallActive, setIsCallActive] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [settings, setSettings] = useState(() =>
    ({ ...DEFAULT_SETTINGS, ...readStorage("aria_settings", {}) })
  );
  const [handoffs, setHandoffs] = useState(() =>
    readStorage("aria_handoffs", [])
  );
  const [lastHandoff, setLastHandoff] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [demoOrder, setDemoOrder] = useState("");
  const [availableVoices, setAvailableVoices] = useState([]);

  const recognitionRef = useRef(null);
  const callActiveRef = useRef(false);
  const speakingRef = useRef(false);
  const transcriptRef = useRef([]);
  const startTimeRef = useRef(null);
  const toolsUsedRef = useRef([]);
  const outcomeRef = useRef("Resolved");
  const customerNameRef = useRef("");
  const orderIdRef = useRef("");
  const conversationStepRef = useRef("idle");
  const conversationIntentRef = useRef("");
  const pendingOrderIdRef = useRef("");
  const pendingPhoneRef = useRef("");
  const handoffReasonRef = useRef("");
  const settingsRef = useRef(settings);
  const lastHandoffRef = useRef(null);
  const endingCallRef = useRef(false);
  const savingCallRef = useRef(false);

  useEffect(() => {
    settingsRef.current = settings;
    localStorage.setItem("aria_settings", JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem("aria_handoffs", JSON.stringify(handoffs));
  }, [handoffs]);

  useEffect(() => {
    const loadVoices = () => {
      if (window.speechSynthesis) {
        setAvailableVoices(window.speechSynthesis.getVoices());
      }
    };

    loadVoices();

    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    fetchCalls();

    fetch(`${API_URL}/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Backend unavailable");
        setApiStatus("Connected");
      })
      .catch(() => setApiStatus("Disconnected"));

    return () => {
      callActiveRef.current = false;
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  async function fetchCalls() {
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/calls/`);
      if (!response.ok) throw new Error("Could not load call history");

      const data = await response.json();
      setCalls(Array.isArray(data) ? data : data.calls || []);
      setApiStatus("Connected");
    } catch (error) {
      console.error("Call history error:", error);
      setApiStatus("Disconnected");
    } finally {
      setLoading(false);
    }
  }

  function updateSetting(key, value) {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function addTool(tool) {
    if (!toolsUsedRef.current.includes(tool)) {
      toolsUsedRef.current.push(tool);
    }
  }

  function addTranscript(speaker, message, extra = {}) {
    const entry = {
      speaker,
      message,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      ...extra,
    };

    transcriptRef.current = [...transcriptRef.current, entry];
    setTranscript(transcriptRef.current);
  }

  function resetOrderConversation() {
    conversationStepRef.current = "idle";
    conversationIntentRef.current = "";
    pendingOrderIdRef.current = "";
    pendingPhoneRef.current = "";
    handoffReasonRef.current = "";
  }

  function detectLanguage(message) {
    const language = settingsRef.current.language;

    if (language !== "Auto") return language;

    return /[\u0900-\u097F]/.test(message) ? "Hindi" : "English";
  }

  function isHindi(message) {
    return detectLanguage(message) === "Hindi";
  }

  function isHinglish() {
    return settingsRef.current.language === "Hinglish";
  }

  function getIntent(message) {
    const text = message.toLowerCase().trim();

    if (
      /return policy|refund policy|return my|want to return|how.*return|refund/.test(text) ||
      /वापस|रिफंड|रिटर्न/.test(text)
    ) return "return_faq";

    if (
      /shipping|delivery charge|shipping charge|free delivery|free shipping|delivery time|how long.*deliver|shipping cost/.test(text) ||
      /डिलीवरी चार्ज|शिपिंग|कितने दिन/.test(text)
    ) return "shipping_faq";

    if (
      /cash on delivery|\bcod\b|upi|payment method|payment options|do you accept cash/.test(text) ||
      /कैश ऑन डिलीवरी|पेमेंट|भुगतान/.test(text)
    ) return "payment_faq";

    if (
      /medical advice|acne cure|eczema|skin disease|skin treatment|medicine|diagnos/.test(text)
    ) return "medical";

    if (
      /discount|coupon|promo code|special offer|exchange policy/.test(text)
    ) return "unsupported";

    if (
      /damaged|broken|defective|wrong product|leaking|received.*damage/.test(text) ||
      /टूटा|खराब|डैमेज/.test(text)
    ) return "damaged";

    if (
      /talk to (a )?human|human agent|customer support agent|representative|talk to someone|speak to someone|real person/.test(text) ||
      /इंसान से|किसी से बात/.test(text)
    ) return "human";

    if (
      /cancel|cancellation|stop my order|cancel my order/.test(text) ||
      text.includes("कैंसिल") ||
      text.includes("कैंसल") ||
      text.includes("रद्द") ||
      text.includes("ऑर्डर रोकना") ||
      text.includes("ऑर्डर बंद करना")
    ) return "cancellation";

    if (
      /where is my order|track my order|track order|order tracking|tracking my order|track shipment|track my shipment|where.*shipment|when will.*arrive|when.*order.*arrive/.test(text) ||
      /मेरा ऑर्डर कहाँ|ऑर्डर ट्रैक|ऑर्डर कहाँ है/.test(text)
    ) return "tracking";

    if (
      /order status|status of my order|has my order been cancelled|check my order status/.test(text) ||
      /ऑर्डर का स्टेटस|ऑर्डर की स्थिति/.test(text)
    ) return "status";

    return "";
  }

  function getFAQReply(intent, message) {
    const hindi = isHindi(message);
    const hinglish = isHinglish();
    const detailed = settingsRef.current.responseLength === "Detailed";

    const replies = {
      return_faq: {
        English: detailed
          ? "Our return policy allows returns within seven days of delivery. Products must be unopened, unused and in their original packaging. If your product is eligible, our support team can guide you through the next steps."
          : "You can return products within seven days if they are unopened, unused and in their original packaging.",
        Hindi: "आप डिलीवरी के सात दिनों के भीतर प्रोडक्ट वापस कर सकते हैं। प्रोडक्ट अनओपन और इस्तेमाल नहीं किया हुआ होना चाहिए और ओरिजिनल पैकेजिंग में होना चाहिए।",
        Hinglish: "Aap delivery ke seven days ke andar product return kar sakte hain, bas product unopened, unused aur original packaging mein hona chahiye.",
      },
      shipping_faq: {
        English: detailed
          ? "We offer free shipping on orders of ₹499 or more. Orders below ₹499 have a shipping charge of ₹50. Standard delivery usually takes three to five business days."
          : "Shipping is free on orders of ₹499 or more. Below ₹499, the shipping charge is ₹50. Delivery usually takes three to five business days.",
        Hindi: "₹499 या उससे अधिक के ऑर्डर पर फ्री शिपिंग है। ₹499 से कम के ऑर्डर पर ₹50 शिपिंग चार्ज है। डिलीवरी में आमतौर पर तीन से पाँच कामकाजी दिन लगते हैं।",
        Hinglish: "₹499 ya usse zyada ke order par free shipping hai. ₹499 se kam ke order par ₹50 charge hai. Delivery mein usually three to five business days lagte hain.",
      },
      payment_faq: {
        English: "Yes! Cash on delivery is available for orders up to ₹2,500. You can pay by cash or UPI at your doorstep.",
        Hindi: "हाँ! ₹2,500 तक के ऑर्डर पर कैश ऑन डिलीवरी उपलब्ध है। आप डिलीवरी के समय कैश या UPI से पेमेंट कर सकते हैं।",
        Hinglish: "Yes! ₹2,500 tak ke orders par Cash on Delivery available hai. Aap doorstep par cash ya UPI se pay kar sakte hain.",
      },
      medical: {
        English: "I'm unable to provide medical advice or diagnose skin conditions. Please consult a qualified dermatologist for personalized guidance.",
        Hindi: "मैं मेडिकल सलाह या त्वचा की बीमारी का निदान नहीं कर सकती। कृपया व्यक्तिगत सलाह के लिए योग्य त्वचा विशेषज्ञ से संपर्क करें।",
        Hinglish: "Main medical advice ya skin condition diagnose nahi kar sakti. Please personalized guidance ke liye qualified dermatologist se consult karein.",
      },
    };

    const language = hindi ? "Hindi" : hinglish ? "Hinglish" : "English";
    return replies[intent]?.[language] || replies[intent]?.English;
  }

  function getGreeting(message) {
    const text = message.toLowerCase().trim();

    if (
      /^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(text) ||
      /^(नमस्ते|नमस्कार|हेलो|हाय)/.test(text)
    ) {
      if (isHindi(message)) {
        return "नमस्ते! Aura Skincare में आपका स्वागत है। मैं Aria हूँ। मैं आपकी कैसे मदद कर सकती हूँ?";
      }

      if (isHinglish()) {
        return "Hello! Aura Skincare mein aapka welcome hai. Main Aria hoon. Bataiye, main aapki kya help kar sakti hoon?";
      }

      return "Hello! Welcome to Aura Skincare. I'm Aria. How can I help you today?";
    }

    return "";
  }

  function getThanksReply(message) {
    if (isHindi(message)) {
      return "आपका स्वागत है! क्या मैं आपकी किसी और चीज़ में मदद कर सकती हूँ?";
    }

    if (isHinglish()) {
      return "You're welcome! Kya main aapki kisi aur cheez mein help kar sakti hoon?";
    }

    return "You're very welcome! Is there anything else I can help you with?";
  }

  function getGoodbyeReply(message) {
    if (isHindi(message)) {
      return "Aura Skincare से संपर्क करने के लिए धन्यवाद। आपका दिन शुभ हो! अलविदा।";
    }

    if (isHinglish()) {
      return "Aura Skincare se baat karne ke liye thank you! Aapka din achha rahe. Goodbye!";
    }

    return "Thank you for contacting Aura Skincare. Have a lovely day. Goodbye!";
  }

  function isGoodbye(message) {
    const text = message.toLowerCase().trim();

    return /^(no|no thanks|no thank you|nope|nothing else|that's all|thats all|all good|i'm good|im good|goodbye|bye|see you|not now|no more help)[.! ]*$/.test(text) ||
      /^(बस|बस इतना ही|अलविदा|और कुछ नहीं|नहीं धन्यवाद|नहीं, धन्यवाद)[.! ]*$/.test(text);
  }

  function isYes(message) {
    const text = message.toLowerCase().trim();

    return /\b(yes|yeah|yep|sure|confirm|go ahead|proceed|do it|please do|haan)\b/i.test(text) ||
      /^(हां|हाँ|जी|जी हाँ|बिल्कुल|कर दीजिए|कर दो|कर दीजिये)[.! ]*$/.test(text);
  }

  function isNo(message) {
    const text = message.toLowerCase().trim();

    return /\b(no|nope|don't|do not|not now|nah|nahi)\b/i.test(text) ||
      /^(नहीं|नही|मत|जी नहीं|नहीं करना)[.! ]*$/.test(text);
  }

  function applyTone(message) {
    const tone = settingsRef.current.tone;

    if (tone === "Formal") {
      return message
        .replace("Sure!", "Certainly.")
        .replace("No problem!", "Certainly, I understand.")
        .replace("I'd be happy to help!", "I would be pleased to assist you.");
    }

    if (tone === "Empathetic" && /damaged|sorry|unable|trouble/i.test(message)) {
      return message.startsWith("I'm sorry")
        ? message
        : `I understand your concern. ${message}`;
    }

    return message;
  }

  function translateToHindi(reply) {
    const text = String(reply || "");

    const translations = [
      [/^Your order has been cancelled successfully\.?$/i,
        "आपका ऑर्डर सफलतापूर्वक कैंसिल कर दिया गया है।"],

      [/^I couldn't identify that order ID\..*/i,
        "मुझे आपका ऑर्डर आईडी समझ नहीं आया। कृपया तीन अंकों का ऑर्डर नंबर बताइए, जैसे 101।"],

      [/^Thank you\. Now please tell me the last four digits of the phone number registered with order (.+)\.?$/i,
        "धन्यवाद। अब कृपया अपने ऑर्डर $1 के साथ रजिस्टर्ड फोन नंबर के आखिरी चार अंक बताइए।"],

      [/^I need exactly the last four digits.*/i,
        "कृपया अपने रजिस्टर्ड फोन नंबर के आखिरी चार अंक बताइए।"],

      [/^Those phone digits don't match.*/i,
        "आपके बताए गए फोन नंबर के अंक हमारे रिकॉर्ड से मेल नहीं खाते। कृपया दोबारा आखिरी चार अंक बताइए।"],

      [/^I couldn't find that order.*/i,
        "मुझे यह ऑर्डर नहीं मिला। कृपया अपना ऑर्डर आईडी दोबारा चेक करके बताइए।"],

      [/^I'm having trouble connecting to our order system.*/i,
        "मुझे अभी ऑर्डर सिस्टम से जुड़ने में परेशानी हो रही है। आपकी जानकारी अभी वेरिफाई नहीं हुई है। कृपया थोड़ी देर बाद दोबारा कोशिश करें।"],

      [/^Your order for (.+) is eligible for cancellation\..*/i,
        "आपका $1 ऑर्डर कैंसिल किया जा सकता है। क्या आप इसे कैंसिल करना चाहेंगे? कृपया हाँ या नहीं में जवाब दें।"],

      [/^Your order is currently (.+)\. Only Processing orders can be cancelled\..*/i,
        "आपका ऑर्डर अभी $1 स्टेटस में है। केवल प्रोसेसिंग ऑर्डर ही कैंसिल किए जा सकते हैं।"],

      [/^Your order (.+) is currently (.+)\.?$/i,
        "आपका ऑर्डर $1 अभी $2 स्टेटस में है।"],

      [/^Your (.+) is currently (.+)\. Expected delivery: (.+)\.?$/i,
        "आपका $1 अभी $2 स्टेटस में है। डिलीवरी की संभावित तारीख: $3।"],

      [/^Your (.+) is currently (.+)\.?$/i,
        "आपका $1 अभी $2 स्टेटस में है।"],

      [/^No problem! Your order has not been cancelled\..*/i,
        "कोई बात नहीं! आपका ऑर्डर कैंसिल नहीं किया गया है। क्या मैं आपकी किसी और चीज़ में मदद कर सकती हूँ?"],

      [/^Please say yes to confirm cancellation or no to keep your order unchanged\.?$/i,
        "ऑर्डर कैंसिल करने की पुष्टि के लिए हाँ कहें। अगर आप ऑर्डर कैंसिल नहीं करना चाहते, तो नहीं कहें।"],

      [/^I'm sorry, but I couldn't complete the cancellation.*/i,
        "माफ़ कीजिए, अभी आपका ऑर्डर कैंसिल नहीं हो पाया है। कृपया हमारी सपोर्ट टीम से संपर्क करें।"],

      [/^Your request has been forwarded to our human support team\..*/i,
        "आपकी रिक्वेस्ट हमारी कस्टमर सपोर्ट टीम को भेज दी गई है। आपका रेफरेंस नंबर दर्ज कर लिया गया है।"],

      [/^I'm sorry your product arrived damaged\..*/i,
        "मुझे खेद है कि आपका प्रोडक्ट खराब हालत में पहुँचा। मैं आपकी रिक्वेस्ट हमारी सपोर्ट टीम को भेजूँगी। कृपया अपना ऑर्डर आईडी बताइए और प्रोडक्ट तथा पैकेजिंग की तस्वीरें तैयार रखें। खराब प्रोडक्ट की शिकायत 48 घंटे के भीतर करें।"],

      [/^I can't confirm that request under our current support policy\..*/i,
        "मैं इस रिक्वेस्ट की मौजूदा सपोर्ट पॉलिसी के तहत पुष्टि नहीं कर सकती। मैं इसे हमारी सपोर्ट टीम को भेज सकती हूँ। कृपया अपना ऑर्डर आईडी बताइए।"],

      [/^Of course\. I'll help you reach our human support team\..*/i,
        "बिल्कुल! मैं आपको हमारी कस्टमर सपोर्ट टीम से जुड़ने में मदद करूँगी। कृपया अपना ऑर्डर आईडी बताइए।"],

      [/^I'm sorry, but I couldn't submit your support request.*/i,
        "माफ़ कीजिए, अभी आपकी सपोर्ट रिक्वेस्ट भेजने में परेशानी हो रही है। कृपया दोबारा कोशिश करें या हमारी सपोर्ट टीम से संपर्क करें।"],

      [/^I'd be happy to help you with Aura Skincare\..*/i,
        "बिल्कुल! मैं Aura Skincare में आपकी मदद कर सकती हूँ। मैं ऑर्डर ट्रैकिंग, कैंसिलेशन, रिटर्न, शिपिंग, पेमेंट और खराब प्रोडक्ट से जुड़ी समस्याओं में आपकी मदद कर सकती हूँ।"],

      [/^I'd be happy to help!\.*/i,
        "बिल्कुल! मैं आपकी मदद कर सकती हूँ। आप मुझसे ऑर्डर ट्रैकिंग, कैंसिलेशन, रिटर्न, शिपिंग, पेमेंट या खराब प्रोडक्ट के बारे में पूछ सकते हैं।"],

      [/^I'm sorry, something went wrong.*/i,
        "माफ़ कीजिए, आपकी रिक्वेस्ट पूरी करने में कुछ परेशानी हुई। कृपया दोबारा कोशिश करें।"],

      [/^Alright! Is there anything else I can help you with\??$/i,
        "ठीक है! क्या मैं आपकी किसी और चीज़ में मदद कर सकती हूँ?"],
    ];

    for (const [pattern, replacement] of translations) {
      if (pattern.test(text)) {
        return text.replace(pattern, replacement);
      }
    }

    return text;
  }

  function convertSpokenDigits(message) {
    const words = message.toLowerCase().match(/[a-z]+|[\u0900-\u097f]+/g) || [];
    return words.map((word) => NUMBER_WORDS[word] || "").join("");
  }

  function extractOrderId(message) {
    const normalized = message.replace(/[०-९]/g, (digit) =>
      String("०१२३४५६७८९".indexOf(digit))
    );

    const text = normalized.toUpperCase();

    const explicit = text.match(/\bORD(?:ER)?[\s-]*(\d{3})\b/);
    if (explicit) return `ORD-${explicit[1]}`;

    const numeric = text.match(/\b(\d{3})\b/);
    if (numeric) return `ORD-${numeric[1]}`;

    const spokenDigits = convertSpokenDigits(message);
    const spokenOrder = spokenDigits.match(/\d{3}/);

    return spokenOrder ? `ORD-${spokenOrder[0]}` : "";
  }

  function extractPhoneDigits(message) {
    const normalized = message.replace(/[०-९]/g, (digit) =>
      String("०१२३४५६७८९".indexOf(digit))
    );

    const directDigits = normalized.replace(/\D/g, "");

    if (directDigits.length >= 4) {
      return directDigits.slice(-4);
    }

    const spokenDigits = convertSpokenDigits(message);

    if (spokenDigits.length >= 4) {
      return spokenDigits.slice(-4);
    }

    return "";
  }

  function speakResponse(message, endAfterSpeech = false) {
    if (!window.speechSynthesis) {
      setErrorMessage("Speech output is not supported by this browser.");
      if (endAfterSpeech) endCall();
      return;
    }

    window.speechSynthesis.cancel();

    speakingRef.current = true;
    endingCallRef.current = endAfterSpeech;
    setCallStatus("Speaking");

    recognitionRef.current?.stop();

    const currentSettings = settingsRef.current;
    const utterance = new SpeechSynthesisUtterance(message);

    utterance.rate = Number(currentSettings.speed);
    utterance.pitch = currentSettings.tone === "Friendly" ? 1.08 : 1;

    const detected = currentSettings.language === "Hindi"
      ? "Hindi"
      : currentSettings.language === "Hinglish"
        ? "Hinglish"
        : detectLanguage(message);

    utterance.lang = detected === "Hindi" ? "hi-IN" : "en-IN";

    const voices = window.speechSynthesis.getVoices();

    if (currentSettings.voice !== "Default") {
      const selectedVoice = voices.find(
        (voice) => voice.name === currentSettings.voice
      );
      if (selectedVoice) utterance.voice = selectedVoice;
    } else {
      const preferred = voices.find((voice) =>
        voice.lang?.toLowerCase().startsWith(detected === "Hindi" ? "hi" : "en")
      );
      if (preferred) utterance.voice = preferred;
    }

    const finishSpeech = () => {
      speakingRef.current = false;

      if (endingCallRef.current) {
        endingCallRef.current = false;
        endCall();
        return;
      }

      if (callActiveRef.current) {
        setCallStatus("Listening");

        try {
          recognitionRef.current?.start();
        } catch (error) {
          console.log("Recognition restart:", error);
        }
      }
    };

    utterance.onend = finishSpeech;
    utterance.onerror = finishSpeech;

    window.speechSynthesis.speak(utterance);
  }

  async function lookupOrder(orderId, phoneLast4) {
    addTool("get_order_details");

    const response = await fetch(`${API_URL}/orders/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: orderId,
        phone_last4: phoneLast4,
      }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      // Safe fallback for non-JSON backend responses.
    }

    if (!response.ok) {
      const error = new Error("verification_failed");
      error.status = response.status;
      throw error;
    }

    return data.order || data;
  }

  async function cancelOrder() {
    addTool("cancel_order");

    const response = await fetch(`${API_URL}/orders/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: pendingOrderIdRef.current,
        phone_last4: pendingPhoneRef.current,
        confirm: true,
      }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      // Safe fallback.
    }

    if (!response.ok || data.success === false) {
      throw new Error("cancellation_failed");
    }

    return data;
  }

  async function createHandoff(order) {
    addTool("transfer_to_human");

    const summary =
      `Customer: ${order?.customer_name || customerNameRef.current || "Customer"}. ` +
      `Product: ${order?.product || "Not specified"}. ` +
      `Order status: ${order?.status || "Not verified"}. ` +
      `Reason: ${handoffReasonRef.current}.`;

    const response = await fetch(`${API_URL}/orders/handoff`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: order?.customer_name || customerNameRef.current || "Customer",
        order_id: pendingOrderIdRef.current || null,
        reason: handoffReasonRef.current,
        summary,
      }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      // Safe fallback.
    }

    if (!response.ok || data.success === false) {
      throw new Error("handoff_failed");
    }

    const handoff = {
      handoffId: data.handoff_id,
      customerName: data.customer_name,
      orderId: data.order_id,
      reason: data.reason,
      summary: data.summary,
      status: data.status || "Pending",
      createdAt: new Date().toLocaleString(),
    };

    lastHandoffRef.current = handoff;
    setLastHandoff(handoff);
    setHandoffs((previous) => [handoff, ...previous]);

    return handoff;
  }

  async function saveCallRecord() {
    if (savingCallRef.current || !transcriptRef.current.length) return;

    savingCallRef.current = true;

    const duration = startTimeRef.current
      ? Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000))
      : 0;

    const responseTimes = transcriptRef.current
      .filter((item) => typeof item.responseTimeMs === "number")
      .map((item) => item.responseTimeMs);

    const averageResponseTime = responseTimes.length
      ? Math.round(responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length)
      : null;

    const record = {
      customer_name: customerNameRef.current || null,
      phone_number: pendingPhoneRef.current
        ? `XXXXXX${pendingPhoneRef.current}`
        : null,
      order_id: orderIdRef.current || null,
      transcript: transcriptRef.current,
      tools_used: toolsUsedRef.current,
      summary:
        transcriptRef.current
          .map((item) => `${item.speaker}: ${item.message}`)
          .join(" | ")
          .slice(0, 3500) +
        (averageResponseTime !== null
          ? ` | Average response time: ${averageResponseTime} ms`
          : ""),
      outcome: outcomeRef.current,
      duration_seconds: duration,
    };

    try {
      const response = await fetch(`${API_URL}/calls/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });

      if (!response.ok) throw new Error("Could not save call.");

      setSaveMessage("Call successfully saved.");
      await fetchCalls();
    } catch (error) {
      console.error("Save call error:", error);
      setSaveMessage("Call could not be saved. Please check your backend connection.");
    } finally {
      savingCallRef.current = false;
    }
  }

  async function processCustomerMessage(customerMessage) {
    const text = customerMessage.toLowerCase().trim();
    const startedAt = performance.now();

    addTranscript("Customer", customerMessage);
    setCallStatus("Thinking");

    let reply = "";
    let shouldEndAfterSpeech = false;

    try {
      if (conversationStepRef.current === "awaiting_cancel_confirmation") {
        if (isYes(customerMessage)) {
          try {
            const data = await cancelOrder();
            reply = data.message || "Your order has been cancelled successfully.";
            outcomeRef.current = "Resolved";
            resetOrderConversation();
          } catch (error) {
            console.error("Cancellation error:", error);
            reply = "I'm sorry, but I couldn't complete the cancellation right now. Your order has not been confirmed as cancelled. Please contact our support team for help.";
            outcomeRef.current = "Needs Follow-up";
            resetOrderConversation();
          }
        } else if (isNo(customerMessage)) {
          reply = "No problem! Your order has not been cancelled. Is there anything else I can help you with?";
          resetOrderConversation();
        } else {
          reply = "Please say yes to confirm cancellation or no to keep your order unchanged.";
        }
      }

      else if (conversationStepRef.current === "awaiting_order_id") {
        const orderId = extractOrderId(customerMessage);

        if (!orderId) {
          reply = "I couldn't identify that order ID. Please say the three-digit number, for example 101, or say ORD-101.";
        } else {
          pendingOrderIdRef.current = orderId;
          orderIdRef.current = orderId;
          conversationStepRef.current = "awaiting_phone";

          reply = `Thank you. Now please tell me the last four digits of the phone number registered with order ${orderId}.`;
        }
      }

      else if (conversationStepRef.current === "awaiting_phone") {
        const phone = extractPhoneDigits(customerMessage);

        if (!phone || phone.length !== 4) {
          reply = "I need exactly the last four digits of your registered phone number. Please say all four digits clearly.";
        } else {
          pendingPhoneRef.current = phone;

          try {
            const order = await lookupOrder(
              pendingOrderIdRef.current,
              pendingPhoneRef.current
            );

            orderIdRef.current = pendingOrderIdRef.current;
            customerNameRef.current = order.customer_name || "";

            const intent = conversationIntentRef.current;

            if (intent === "tracking") {
              reply =
                `I found your order! Your ${order.product} is currently ${order.status}. ` +
                (order.expected_delivery
                  ? `Expected delivery: ${order.expected_delivery}.`
                  : "");

              resetOrderConversation();
            } else if (intent === "status") {
              reply = `Your order ${pendingOrderIdRef.current} is currently ${order.status}.`;
              resetOrderConversation();
            } else if (intent === "cancellation") {
              if (String(order.status).toLowerCase() === "processing") {
                reply =
                  `Your order for ${order.product} is eligible for cancellation. ` +
                  "Would you like me to cancel it? Please say yes or no.";

                conversationStepRef.current = "awaiting_cancel_confirmation";
              } else {
                reply =
                  `Your order is currently ${order.status}. Only Processing orders can be cancelled. ` +
                  "If it has shipped or is out for delivery, you may refuse the delivery at your door.";

                resetOrderConversation();
              }
            } else if (intent === "handoff") {
              const handoff = await createHandoff(order);

              reply =
                `Your request has been forwarded to our human support team. ` +
                `Your reference number is ${handoff.handoffId}. ` +
                "Our team can follow up using this reference.";

              outcomeRef.current = "Transferred";
              resetOrderConversation();
              setActiveTab("Handoff");
            }
          } catch (error) {
            console.error("Order verification error:", error);

            if (error.status === 403) {
              pendingPhoneRef.current = "";
              conversationStepRef.current = "awaiting_phone";
              reply = "Those phone digits don't match our records. Please check the registered number and try the last four digits again.";
            } else if (error.status === 404) {
              pendingOrderIdRef.current = "";
              pendingPhoneRef.current = "";
              conversationStepRef.current = "awaiting_order_id";
              reply = "I couldn't find that order. Please check your order ID and tell me the three-digit number again.";
            } else if (error.message === "handoff_failed") {
              reply = "I'm sorry, but I couldn't submit your support request right now. Please try again or contact our support team.";
              outcomeRef.current = "Needs Follow-up";
              resetOrderConversation();
            } else {
              pendingPhoneRef.current = "";
              conversationStepRef.current = "awaiting_phone";
              reply = "I'm having trouble connecting to our order system. Your details have not been verified. Please try the last four digits again in a moment.";
            }
          }
        }
      }

      else if (
        lastHandoffRef.current &&
        /reference|ticket number|handoff|support request|reason for|what happens next|why was it/.test(text)
      ) {
        const handoff = lastHandoffRef.current;

        if (/reason|why/.test(text)) {
          reply = `Your support request was created because of: ${handoff.reason}.`;
        } else if (/next|happens/.test(text)) {
          reply = `Your request has been recorded with reference number ${handoff.handoffId}. It is marked ${handoff.status}. This demo records the request but does not establish a live human connection.`;
        } else {
          reply = `Your latest support reference number is ${handoff.handoffId}. The reason is ${handoff.reason}.`;
        }
      }

      else if (isGoodbye(customerMessage)) {
        reply = getGoodbyeReply(customerMessage);
        shouldEndAfterSpeech = true;
      }

      else if (getGreeting(customerMessage)) {
        reply = getGreeting(customerMessage);
      } else if (/^(thanks|thank you|thank you so much|thx|धन्यवाद|शुक्रिया)\b/i.test(text)) {
        reply = getThanksReply(customerMessage);
      }

      else {
        const intent = getIntent(customerMessage);

        if (["return_faq", "shipping_faq", "payment_faq", "medical"].includes(intent)) {
          reply = getFAQReply(intent, customerMessage);
        }

        else if (intent === "damaged" || intent === "human" || intent === "unsupported") {
          conversationIntentRef.current = "handoff";
          conversationStepRef.current = "awaiting_order_id";

          handoffReasonRef.current =
            intent === "damaged"
              ? "Damaged or defective product"
              : intent === "unsupported"
                ? "Unsupported policy request"
                : "Customer requested human support";

          outcomeRef.current = "Transferred";

          if (intent === "damaged") {
            reply = "I'm sorry your product arrived damaged. I'll forward this to our human support team. First, please tell me your order ID. Please also keep photos of the product and packaging ready. Damaged products should be reported within 48 hours.";
          } else if (intent === "unsupported") {
            reply = "I can't confirm that request under our current support policy. I'll forward it to our human support team. Please tell me your order ID.";
          } else {
            reply = "Of course. I'll help you reach our human support team. Please tell me your order ID so I can include it with your request.";
          }
        }

        else if (intent) {
          conversationIntentRef.current = intent;
          conversationStepRef.current = "awaiting_order_id";

          if (intent === "tracking") {
            reply = "Sure! I can help track your order. Please tell me your order ID.";
          } else if (intent === "cancellation") {
            reply = settingsRef.current.language === "Hindi"
  ? "बिल्कुल! मैं आपका ऑर्डर कैंसिल करने में मदद कर सकती हूँ। कृपया अपना ऑर्डर आईडी बताइए।"
  : settingsRef.current.language === "Hinglish"
    ? "Bilkul! Main aapka order cancel karne mein help kar sakti hoon. Please apna order ID bataiye."
    : "Of course! I can help with your cancellation. Please tell me your order ID.";
          } else {
            reply = "I can check your order status. Please tell me your order ID.";
          }
        }

        else {
          if (/^(okay|ok|alright|cool|got it)\b/i.test(text)) {
            reply = "Alright! Is there anything else I can help you with?";
          } else {
            reply = settingsRef.current.responseLength === "Detailed"
              ? "I'd be happy to help you with Aura Skincare. I can assist with order tracking, cancellations, returns, shipping information, payment questions and damaged products. For requests outside our support policies, I can forward your request to our human support team."
              : "I'd be happy to help! You can ask me about order tracking, cancellations, returns, shipping, payments, or damaged products.";
          }
        }
      }
    } catch (error) {
      console.error("Conversation error:", error);
      reply = "I'm sorry, something went wrong while processing your request. Please try again.";
      outcomeRef.current = "Needs Follow-up";
    }

    if (settingsRef.current.language === "Hindi") {
      reply = translateToHindi(reply);
    }

    reply = applyTone(reply);

    const responseTimeMs = Math.round(performance.now() - startedAt);

    addTranscript("Aria", reply, { responseTimeMs });
    speakResponse(reply, shouldEndAfterSpeech);
  }

  function startCall() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setErrorMessage("Voice recognition is not supported by this browser. Please use Google Chrome.");
      return;
    }

    if (!window.speechSynthesis) {
      setErrorMessage("Speech output is not supported in this browser.");
      return;
    }

    setErrorMessage("");
    setSaveMessage("");
    setTranscript([]);
    transcriptRef.current = [];
    toolsUsedRef.current = [];
    outcomeRef.current = "Resolved";
    customerNameRef.current = "";
    orderIdRef.current = "";
    startTimeRef.current = Date.now();
    lastHandoffRef.current = null;
    setLastHandoff(null);

    endingCallRef.current = false;
    savingCallRef.current = false;

    resetOrderConversation();

    const recognition = new SpeechRecognition();

    const language = settingsRef.current.language;
    recognition.lang = language === "Hindi" ? "hi-IN" : "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognitionRef.current = recognition;
    callActiveRef.current = true;
    speakingRef.current = false;

    setIsCallActive(true);
    setCallStatus("Listening");

    recognition.onresult = async (event) => {
      if (!callActiveRef.current || speakingRef.current) return;

      const result = event.results[event.results.length - 1];

      if (!result.isFinal) return;

      const customerMessage = result[0].transcript.trim();
      if (!customerMessage) return;

      await processCustomerMessage(customerMessage);
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);

      if (event.error === "not-allowed") {
        setErrorMessage("Microphone permission denied. Please allow microphone access in your browser settings.");
        endCall();
      } else if (event.error === "audio-capture") {
        setErrorMessage("No microphone detected. Please check your microphone.");
        endCall();
      } else if (event.error === "network") {
        setErrorMessage("Speech recognition network error. Please check your internet connection.");
      } else if (
        event.error !== "no-speech" &&
        event.error !== "aborted"
      ) {
        setErrorMessage(`Microphone error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      if (
        callActiveRef.current &&
        !speakingRef.current &&
        !endingCallRef.current
      ) {
        try {
          recognition.start();
        } catch (error) {
          console.log("Recognition restart:", error);
        }
      }
    };

    try {
      recognition.start();

      const greeting =
        settingsRef.current.language === "Hindi"
          ? "नमस्ते! Aura Skincare में आपका स्वागत है। मैं Aria हूँ। मैं आपकी कैसे मदद कर सकती हूँ?"
          : settingsRef.current.language === "Hinglish"
            ? "Hello! Aura Skincare mein aapka welcome hai. Main Aria hoon. Bataiye, main aapki kya help kar sakti hoon?"
            : settingsRef.current.tone === "Formal"
              ? "Welcome to Aura Skincare. I am Aria, your virtual support assistant. How may I assist you?"
              : "Hello! Welcome to Aura Skincare. I'm Aria, your virtual support assistant. How can I help you today?";

      addTranscript("Aria", greeting);
      speakResponse(greeting);
    } catch (error) {
      console.error("Start call error:", error);
      callActiveRef.current = false;
      setIsCallActive(false);
      setCallStatus("Microphone Error");
      setErrorMessage("Could not start the microphone. Please check browser permissions and try again.");
    }
  }

  async function endCall() {
    if (!callActiveRef.current) return;

    callActiveRef.current = false;
    speakingRef.current = false;
    endingCallRef.current = false;

    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();

    resetOrderConversation();

    setIsCallActive(false);
    setCallStatus("Ready");

    await saveCallRecord();
  }

  function previewVoice() {
    if (!window.speechSynthesis) {
      setErrorMessage("Speech output is not supported in this browser.");
      return;
    }

    const test = new SpeechSynthesisUtterance(
      settings.language === "Hindi"
        ? "नमस्ते! मैं Aria हूँ। Aura Skincare में आपका स्वागत है।"
        : settings.language === "Hinglish"
          ? "Hello! Main Aria hoon. Aura Skincare mein aapka welcome hai."
          : "Hello! I'm Aria, your Aura Skincare assistant."
    );

    test.rate = Number(settings.speed);
    test.lang = settings.language === "Hindi" ? "hi-IN" : "en-IN";
    test.pitch = settings.tone === "Friendly" ? 1.08 : 1;

    if (settings.voice !== "Default") {
      const selectedVoice = availableVoices.find(
        (voice) => voice.name === settings.voice
      );
      if (selectedVoice) test.voice = selectedVoice;
    } else if (settings.language === "Hindi") {
      const hindiVoice = availableVoices.find((voice) =>
        voice.lang?.toLowerCase().startsWith("hi")
      );
      if (hindiVoice) test.voice = hindiVoice;
    }

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(test);
  }

  function resetDemoData() {
    if (!window.confirm("The sample order reset must be performed from the backend. Continue to see the reset instructions?")) {
      return;
    }

    setDemoOrder("");
    setErrorMessage(
      "To restore sample order statuses, open your backend terminal and run: python seed.py. This resets sample order statuses; it does not delete saved call records."
    );
  }

  const totalCalls = calls.length;

  const resolvedCalls = calls.filter(
    (call) => call.outcome === "Resolved"
  ).length;

  const transferredCalls = calls.filter(
    (call) => call.outcome === "Transferred"
  ).length;

  const resolutionRate = totalCalls
    ? Math.round((resolvedCalls / totalCalls) * 100)
    : 0;

  const supportReasons = handoffs.reduce((result, item) => {
    const reason = item.reason || "Other";
    result[reason] = (result[reason] || 0) + 1;
    return result;
  }, {});

  const navigation = [
    { name: "Voice Agent", icon: "🎙️" },
    { name: "Call History", icon: "📞" },
    { name: "Dashboard", icon: "📊" },
    { name: "Handoff", icon: "🤝" },
    { name: "Settings", icon: "⚙️" },
  ];

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">A</div>
          <div>
            <h2>ARIA</h2>
            <span>AI SUPPORT AGENT</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${activeTab === item.name ? "active" : ""}`}
              onClick={() => setActiveTab(item.name)}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="connection-card">
            <div className="connection-heading">
              <span className={`status-dot ${apiStatus === "Connected" ? "online" : ""}`}></span>
              Backend
            </div>
            <p>{apiStatus}</p>
          </div>

          <div className="profile">
            <div className="profile-avatar">AS</div>
            <div>
              <strong>Aura Skincare</strong>
              <span>Admin Workspace</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>{activeTab}</strong>
          </div>
          <div className="topbar-right">
            <span className="live-indicator">
              <span className={`status-dot ${apiStatus === "Connected" ? "online" : ""}`}></span>
              System {apiStatus}
            </span>
            <div className="top-avatar">AS</div>
          </div>
        </header>

        <section className="page-content">
          {errorMessage && (
            <div className="panel-card" style={{ marginBottom: 16, color: "#b45309" }}>
              {errorMessage}
              <button className="text-button" onClick={() => setErrorMessage("")}>Dismiss</button>
            </div>
          )}

          {saveMessage && (
            <div className="panel-card" style={{ marginBottom: 16 }}>
              {saveMessage}
            </div>
          )}

          {activeTab === "Voice Agent" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">AI CUSTOMER EXPERIENCE</span>
                  <h1>Good day, Admin 👋</h1>
                  <p>Manage your AI voice assistant for Aura Skincare.</p>
                </div>
                <span className="date-label">ARIA · VERSION 1.0</span>
              </div>

              <div className="stats-grid">
                <StatCard title="Total Calls" value={totalCalls} icon="📞" detail="Recorded calls" />
                <StatCard title="Resolved Calls" value={resolvedCalls} icon="✓" detail="Successfully resolved" />
                <StatCard title="Human Transfers" value={transferredCalls} icon="↗" detail="Support requests" />
                <StatCard title="Resolution Rate" value={`${resolutionRate}%`} icon="%" detail="Recorded calls" />
              </div>

              <div className="voice-layout">
                <div className="voice-card">
                  <span className="eyebrow">VOICE ASSISTANT</span>
                  <h2>Meet Aria</h2>
                  <p className="voice-description">
                    Your intelligent customer support assistant for Aura Skincare.
                  </p>

                  <div className="voice-animation">
                    <div className="voice-orbit orbit-one"></div>
                    <div className="voice-orbit orbit-two"></div>
                    <div className="voice-core">✦</div>
                  </div>

                  <div className="call-status">{callStatus}</div>

                  <div className="transcript-box">
                    {transcript.length === 0 ? (
                      <p className="empty-text">
                        Your conversation will appear here when you start a call.
                      </p>
                    ) : (
                      transcript.map((item, index) => (
                        <div className="transcript-message" key={index}>
                          <div className="transcript-heading">
                            <strong>{item.speaker}</strong>
                            <span>{item.timestamp}</span>
                          </div>
                          <p>{item.message}</p>
                        </div>
                      ))
                    )}
                  </div>

                  {!isCallActive ? (
                    <button className="primary-button" onClick={startCall}>
                      🎙️ Start Call
                    </button>
                  ) : (
                    <button className="primary-button end-call-button" onClick={endCall}>
                      ⏹ End Call & Save
                    </button>
                  )}

                  <p className="empty-text">
                    Calls are saved when you end the conversation.
                  </p>
                </div>

                <div className="side-panel">
                  <div className="panel-card">
                    <div className="panel-title">
                      <h3>Sample Orders</h3>
                    </div>
                    <p className="empty-text">
                      Use these details to test order verification.
                    </p>

                    <select
                      value={demoOrder}
                      onChange={(event) => setDemoOrder(event.target.value)}
                      style={{ width: "100%", padding: 10, marginBottom: 10 }}
                    >
                      <option value="">Choose a sample order</option>
                      {SAMPLE_ORDERS.map((order) => (
                        <option key={order.id} value={order.id}>
                          {order.id} — {order.name}
                        </option>
                      ))}
                    </select>

                    {demoOrder && (
                      <div className="overview-row">
                        <span>Test phone digits</span>
                        <strong>
                          {SAMPLE_ORDERS.find((o) => o.id === demoOrder)?.phone}
                        </strong>
                      </div>
                    )}

                    <button className="secondary-button" onClick={resetDemoData}>
                      Reset Demo Data
                    </button>
                  </div>

                  <div className="panel-card">
                    <div className="panel-title">
                      <h3>Recent Calls</h3>
                      <button className="text-button" onClick={() => setActiveTab("Call History")}>
                        View all →
                      </button>
                    </div>

                    {calls.length === 0 ? (
                      <p className="empty-text">No calls recorded yet.</p>
                    ) : (
                      calls.slice(0, 4).map((call) => (
                        <div className="recent-call" key={call.id}>
                          <div className="call-avatar">
                            {(call.customer_name || "C")[0]}
                          </div>
                          <div className="call-info">
                            <strong>{call.customer_name || "Unknown"}</strong>
                            <span>{call.order_id || "No order linked"}</span>
                          </div>
                          <span className="outcome">
                            {call.outcome || "Recorded"}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "Call History" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">CUSTOMER INTERACTIONS</span>
                  <h1>Call History</h1>
                  <p>View saved customer conversations and transcripts.</p>
                </div>
                <button className="secondary-button" onClick={fetchCalls}>↻ Refresh</button>
              </div>

              <div className="panel-card history-card">
                <div className="panel-title">
                  <h3>Recorded Calls ({totalCalls})</h3>
                  <span className="history-label">DATABASE</span>
                </div>

                {loading ? (
                  <p className="empty-text">Loading call records...</p>
                ) : calls.length === 0 ? (
                  <p className="empty-text">No calls recorded yet. Complete a voice call and end it to save it.</p>
                ) : (
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Order ID</th>
                          <th>Tools Used</th>
                          <th>Outcome</th>
                          <th>Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {calls.map((call) => (
                          <tr key={call.id}>
                            <td><strong>{call.customer_name || "Unknown"}</strong></td>
                            <td>{call.order_id || "—"}</td>
                            <td>{call.tools_used?.join(", ") || "None"}</td>
                            <td>{call.outcome || "Recorded"}</td>
                            <td>{call.duration_seconds || 0}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {calls.map((call) => (
                <div className="panel-card" key={`transcript-${call.id}`} style={{ marginTop: 14 }}>
                  <h3>
                    {call.customer_name || "Customer"} — Call #{call.id}
                  </h3>
                  <p className="empty-text">{call.summary || "No summary available."}</p>
                  {(call.transcript || []).map((item, index) => (
                    <div className="transcript-message" key={index}>
                      <div className="transcript-heading">
                        <strong>{item.speaker}</strong>
                        <span>{item.timestamp}</span>
                      </div>
                      <p>{item.message}</p>
                      {typeof item.responseTimeMs === "number" && (
                        <span className="empty-text">
                          Response time: {item.responseTimeMs} ms
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </>
          )}

          {activeTab === "Dashboard" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">PERFORMANCE ANALYTICS</span>
                  <h1>Manager Dashboard</h1>
                  <p>Monitor customer support performance.</p>
                </div>
                <button className="secondary-button" onClick={fetchCalls}>↻ Refresh</button>
              </div>

              <div className="stats-grid">
                <StatCard title="Calls Handled" value={totalCalls} icon="📞" detail="Recorded calls" />
                <StatCard title="Resolved" value={resolvedCalls} icon="✓" detail="Resolved calls" />
                <StatCard title="Follow-up Needed" value={transferredCalls} icon="↗" detail="Human transfers" />
                <StatCard title="Resolution Rate" value={`${resolutionRate}%`} icon="%" detail="Resolved / total calls" />
              </div>

              <div className="panel-card">
                <h3>Top Support Reasons</h3>
                {Object.keys(supportReasons).length === 0 ? (
                  <p className="empty-text">Support reason analytics will appear after handoff requests.</p>
                ) : (
                  Object.entries(supportReasons).map(([reason, count]) => (
                    <div className="overview-row" key={reason}>
                      <span>{reason}</span>
                      <strong>{count}</strong>
                    </div>
                  ))
                )}
              </div>

              <div className="panel-card" style={{ marginTop: 16 }}>
                <h3>Call Outcomes</h3>
                <p className="empty-text">
                  {resolvedCalls} resolved calls and {transferredCalls} transferred calls out of {totalCalls} recorded calls.
                </p>
              </div>
            </>
          )}

          {activeTab === "Handoff" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">HUMAN SUPPORT</span>
                  <h1>Handoff History</h1>
                  <p>Requests forwarded by Aria to human support.</p>
                </div>
              </div>

              {handoffs.length === 0 ? (
                <div className="panel-card">
                  <p className="empty-text">No handoff requests saved in this browser yet.</p>
                </div>
              ) : (
                handoffs.map((item, index) => (
                  <div className="panel-card" key={item.handoffId || index} style={{ marginBottom: 14 }}>
                    <div className="panel-title">
                      <h3>Support Request #{item.handoffId}</h3>
                      <span className="history-label">{item.status}</span>
                    </div>
                    <div className="overview-row">
                      <span>Customer</span>
                      <strong>{item.customerName}</strong>
                    </div>
                    <div className="overview-row">
                      <span>Order ID</span>
                      <strong>{item.orderId || "Not provided"}</strong>
                    </div>
                    <div className="overview-row">
                      <span>Reason</span>
                      <strong>{item.reason}</strong>
                    </div>
                    <div className="overview-row">
                      <span>Created</span>
                      <strong>{item.createdAt}</strong>
                    </div>
                    <p>{item.summary}</p>
                  </div>
                ))
              )}

              <p className="empty-text">
                Handoff history is stored in this browser. A live human connection is not established by this demo.
              </p>
            </>
          )}

          {activeTab === "Settings" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">CONFIGURATION</span>
                  <h1>Assistant Settings</h1>
                  <p>Customize Aria's voice and response preferences.</p>
                </div>
              </div>

              <div className="panel-card settings-card">
                <h3>Speech Speed</h3>
                <p>{Number(settings.speed).toFixed(1)}x</p>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.1"
                  value={settings.speed}
                  onChange={(event) => updateSetting("speed", Number(event.target.value))}
                  style={{ width: "100%" }}
                />

                <div className="overview-row">
                  <span>Conversation Tone</span>
                  <select
                    value={settings.tone}
                    onChange={(event) => updateSetting("tone", event.target.value)}
                  >
                    <option>Friendly</option>
                    <option>Formal</option>
                    <option>Empathetic</option>
                  </select>
                </div>

                <div className="overview-row">
                  <span>Language</span>
                  <select
                    value={settings.language}
                    onChange={(event) => updateSetting("language", event.target.value)}
                  >
                    <option>Auto</option>
                    <option>English</option>
                    <option>Hindi</option>
                    <option>Hinglish</option>
                  </select>
                </div>

                <div className="overview-row">
                  <span>Response Length</span>
                  <select
                    value={settings.responseLength}
                    onChange={(event) => updateSetting("responseLength", event.target.value)}
                  >
                    <option>Short</option>
                    <option>Detailed</option>
                  </select>
                </div>

                <div className="overview-row">
                  <span>Voice</span>
                  <select
                    value={settings.voice}
                    onChange={(event) => updateSetting("voice", event.target.value)}
                  >
                    <option value="Default">Default browser voice</option>
                    {availableVoices.map((voice) => (
                      <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                </div>

                <p className="empty-text">
                  Available voices depend on your browser and operating system.
                </p>

                <button className="secondary-button" onClick={previewVoice}>
                  ▶ Preview Voice
                </button>

                <h3 style={{ marginTop: 24 }}>Custom Instructions</h3>
                <p className="empty-text">
                  Add style guidance for Aria. Company policies, verification requirements and safety rules always take priority.
                </p>
                <textarea
                  value={settings.instructions}
                  onChange={(event) => updateSetting("instructions", event.target.value)}
                  placeholder="Example: Keep greetings warm and concise..."
                  rows={4}
                  style={{ width: "100%", padding: 12 }}
                />

                <div style={{ marginTop: 16 }}>
                  <button
                    className="secondary-button"
                    onClick={() => setSettings({ ...DEFAULT_SETTINGS })}
                  >
                    Reset Settings
                  </button>
                  <span className="empty-text" style={{ marginLeft: 12 }}>
                    Settings save automatically.
                  </span>
                </div>

                <p className="empty-text" style={{ marginTop: 16 }}>
                  Language note: Hindi recognition uses the browser's Hindi speech model. Auto and Hinglish use English recognition with basic bilingual phrase handling. Recognition quality depends on browser support.
                </p>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon, detail }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <h2>{value}</h2>
      <p>{detail}</p>
    </div>
  );
}

export default App;
