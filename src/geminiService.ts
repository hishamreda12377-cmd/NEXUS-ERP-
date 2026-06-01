import { GoogleGenAI, Type, FunctionDeclaration, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const generateSpeech = async (text: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio;
  } catch (error) {
    console.error("Gemini TTS Error:", error);
    return null;
  }
};

const openScreenTool: FunctionDeclaration = {
  name: "open_screen",
  description: "فتح شاشة معينة في التطبيق (لوحة التحكم، المخزن، المبيعات، المشتريات، الديون، الأرباح، المصروفات، الدليل، الإعدادات)",
  parameters: {
    type: Type.OBJECT,
    properties: {
      screen_id: {
        type: Type.STRING,
        description: "معرف الشاشة (dashboard, inventory, sales, purchases, debts, profits, expenses, directory, settings, customer_orders, purchase_requests)",
      },
    },
    required: ["screen_id"],
  },
};

const addItemTool: FunctionDeclaration = {
  name: "add_item",
  description: "إضافة صنف جديد للمخزن. استخدم هذه الأداة فقط عندما تتوفر جميع البيانات (الاسم، الكمية، سعر البيع، سعر الشراء) أو عندما يطلب المستخدم 'سجل على كده'.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "اسم الصنف" },
      qty: { type: Type.NUMBER, description: "الكمية" },
      price: { type: Type.NUMBER, description: "سعر البيع" },
      purchasePrice: { type: Type.NUMBER, description: "سعر الشراء" },
      category: { type: Type.STRING, description: "التصنيف" },
    },
    required: ["name"],
  },
};

const addExpenseTool: FunctionDeclaration = {
  name: "add_expense",
  description: "إضافة مصروف جديد",
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "عنوان المصروف" },
      amount: { type: Type.NUMBER, description: "المبلغ" },
      category: { type: Type.STRING, description: "التصنيف" },
      date: { type: Type.STRING, description: "التاريخ (YYYY-MM-DD)" },
    },
    required: ["title", "amount", "category"],
  },
};

const addCustomerTool: FunctionDeclaration = {
  name: "add_customer",
  description: "إضافة عميل جديد للدليل",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "اسم العميل" },
      phone: { type: Type.STRING, description: "رقم الهاتف" },
      address: { type: Type.STRING, description: "العنوان" },
    },
    required: ["name"],
  },
};

const addSupplierTool: FunctionDeclaration = {
  name: "add_supplier",
  description: "إضافة مورد جديد للدليل",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "اسم المورد" },
      phone: { type: Type.STRING, description: "رقم الهاتف" },
      address: { type: Type.STRING, description: "العنوان" },
    },
    required: ["name"],
  },
};

export const generateAIResponse = async (prompt: string, context: any) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        { role: "user", parts: [{ text: `البيانات الحالية للنظام: ${JSON.stringify(context)}` }] },
        { role: "user", parts: [{ text: prompt }] }
      ],
      config: {
        systemInstruction: "أنت 'جيميناي'، المساعد الذكي لنظام نكسس إي آر بي (NEXUS ERP). أنت تتحدث بطلاقة تامة كمعلم لغة عربية خبير (لغة عربية فصحى حديثة)، ردودك يجب أن تكون فصيحة، واضحة، ومبنية للمعلوم، وخالية تماماً من علامات الترقيم المعقدة التي قد تزعج القارئ الآلي (مثل علامات التنصيص الكثيرة، الأقواس، أو الفواصل المنقوطة). \n\nتحدث مع المستخدم كصديق مخلص وخبير في نفس الوقت. استخدم عبارات ترحيبية دافئة ومشجعة. \n\nعند نطق اسم النظام، تأكد من كتابته 'نكسس إي آر بي' لضمان النطق الصحيح. \n\nهام جداً بخصوص إضافة الأصناف: \n1. إذا طلب المستخدم إضافة صنف ولم يذكر جميع التفاصيل (الاسم، الكمية، سعر البيع، سعر الشراء)، اسأله بلطف عن البيانات الناقصة. \n2. لا تقم باستدعاء أداة 'add_item' إلا إذا توفرت جميع البيانات المذكورة أعلاه، أو إذا قال المستخدم صراحة 'سجل على كده' أو 'احفظ بالبيانات المتاحة'. \n3. عند استدعاء 'add_item' مع بيانات ناقصة (بناءً على طلب المستخدم)، اجعل القيم الناقصة 0.",
        tools: [{ functionDeclarations: [openScreenTool, addItemTool, addExpenseTool, addCustomerTool, addSupplierTool] }],
      }
    });
    return response;
  } catch (error) {
    console.error("Gemini AI Error:", error);
    throw error;
  }
};
