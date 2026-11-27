export type LanguageCode = 'en' | 'hi';

export interface UiCopy {
  nav: {
    overview: string;
    trends: string;
    indoor: string;
    travel: string;
    community: string;
  };
  actions: {
    changeLocation: string;
    refresh: string;
    skipToContent: string;
  };
  overview: {
    dispersionHeading: string;
    pollutantsHeading: string;
    dailyDecisionsHeading: string;
    cleanestWindowTitle: string;
    assistantTitle: string;
    generateBriefing: string;
    askPlaceholder: string;
    askButton: string;
    placesTitle: string;
  };
  footer: {
    disclaimer: string;
    attribution: string;
  };
}

export const UI_TRANSLATIONS: Record<LanguageCode, UiCopy> = {
  en: {
    nav: {
      overview: 'Overview',
      trends: 'Trends & Alerts',
      indoor: 'Indoor',
      travel: 'Travel',
      community: 'Community',
    },
    actions: {
      changeLocation: 'Change Location',
      refresh: 'Refresh',
      skipToContent: 'Skip to main content',
    },
    overview: {
      dispersionHeading: 'Current Dispersion & Weather Context',
      pollutantsHeading: 'Measured & Modeled Pollutants',
      dailyDecisionsHeading: 'Practical Daily Decisions',
      cleanestWindowTitle: 'Next 24h Cleanest Exposure Window',
      assistantTitle: 'Grounded Environmental Assistant',
      generateBriefing: 'Generate Full AI Briefing',
      askPlaceholder: 'e.g., Is evening outdoor running reasonable here today?',
      askButton: 'Ask ClearAir',
      placesTitle: 'Nearby Places & Transit Grounding',
    },
    footer: {
      disclaimer: 'ClearAir AI · Environmental guidance is informational and non-diagnostic.',
      attribution: 'Atmospheric data via Open-Meteo (Copernicus CAMS) · Grounded AI via Gemini',
    },
  },
  hi: {
    nav: {
      overview: 'अवलोकन',
      trends: 'रुझान व अलर्ट',
      indoor: 'घर के भीतर',
      travel: 'यात्रा',
      community: 'समुदाय',
    },
    actions: {
      changeLocation: 'स्थान बदलें',
      refresh: 'ताज़ा करें',
      skipToContent: 'मुख्य सामग्री पर जाएं',
    },
    overview: {
      dispersionHeading: 'वर्तमान मौसम और फैलाव की स्थिति',
      pollutantsHeading: 'मापे गए और मॉडल किए गए प्रदूषक',
      dailyDecisionsHeading: 'व्यावहारिक दैनिक निर्णय',
      cleanestWindowTitle: 'अगले 24 घंटों का सबसे स्वच्छ समय',
      assistantTitle: 'तथ्य-आधारित पर्यावरण सहायक',
      generateBriefing: 'एआई ब्रीफिंग तैयार करें',
      askPlaceholder: 'जैसे: क्या आज शाम बाहर दौड़ना उचित रहेगा?',
      askButton: 'पूछें',
      placesTitle: 'आसपास के स्थान और ट्रांज़िट केंद्र',
    },
    footer: {
      disclaimer: 'ClearAir AI · पर्यावरणीय मार्गदर्शन केवल जानकारी हेतु है, चिकित्सीय सलाह नहीं।',
      attribution: 'वायुमंडलीय डेटा: Open-Meteo (Copernicus CAMS) · एआई: Gemini',
    },
  },
};
