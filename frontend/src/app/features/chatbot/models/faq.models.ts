export interface FAQ {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  category: string;
  active: boolean;
}

export interface FAQInput {
  question: string;
  answer: string;
  keywords: string[];
  category: string;
}

export interface ChatAnswer {
  matched: boolean;
  answer: string;
  faq_id: string | null;
  question?: string;
}
