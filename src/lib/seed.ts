import qaFinalQuestions from './seeds/qa-final.json' with { type: 'json' };
import qaMcqQuestions from './seeds/qa-mcq.json' with { type: 'json' };
import qaWrittenQuestions from './seeds/qa-written.json' with { type: 'json' };
import type { Exam, Question } from './types';

export const SEED_EXAM_ID = 'muadalat-exam-1';
export const SEED_EXAM_SLUG = 'muadalat-exam';

export function buildSeedExam(): Exam {
  const now = '2026-12-20T14:00:00.000Z';
  return {
    id: SEED_EXAM_ID,
    slug: SEED_EXAM_SLUG,
    title: 'امتحان المعادلات',
    description: 'اختر الإجابة الصحيحة من بين الاختيارات الأربعة',
    direction: 'rtl',
    durationMinutes: 35,
    isActive: true,
    showSolutions: true,
    createdAt: now,
    updatedAt: now,
    questions: [
      {
        id: 'eq-q01',
        text: 'إذا كان ٦س + ٣ = ٣س + ١٢ فإن ٢س + ١ = ..........',
        options: ['٣', '٥', '٧', '٩'],
        correctIndex: 2,
        solution: '٦س + ٣ = ٣س + ١٢ ⟸ ٣س = ٩ ⟸ س = ٣، إذن ٢س + ١ = ٢ × ٣ + ١ = ٧.',
      },
      {
        id: 'eq-q02',
        text: 'إذا كان ثلاثة أسباع عدد يساوي ٢١، فما هو هذا العدد؟',
        options: ['٤٩', '٥٦', '٦٣', '٧٠'],
        correctIndex: 0,
        solution: '[[fr:٣|٧]] × العدد = ٢١ ⟸ العدد = ٢١ × [[fr:٧|٣]] = ٤٩.',
      },
      {
        id: 'eq-q03',
        text: 'إذا كان ٢٠ ٪ من عدد = ٣٥ ، فما هو هذا العدد؟',
        options: ['١٦٥', '١٨٥', '١٥٥', '١٧٥'],
        correctIndex: 3,
        solution: '٢٠ ٪ = [[fr:١|٥]] ⟸ العدد = ٣٥ × ٥ = ١٧٥.',
      },
      {
        id: 'eq-q04',
        text: 'ستة أمثال [[fr:١|٥]] في س = ٢٤ ، ما قيمة س؟',
        options: ['١٨', '٢٠', '٢٤', '٣٠'],
        correctIndex: 1,
        solution: '٦ × [[fr:١|٥]] × س = ٢٤ ⟸ [[fr:٦|٥]] س = ٢٤ ⟸ س = ٢٤ × [[fr:٥|٦]] = ٢٠.',
      },
      {
        id: 'eq-q05',
        text: 'إذا كان −[[mx:٢|١|٢]] س = ١٥ فإن س = ..........',
        options: ['٦', '[[ng:−٣٧٫٥]]', '[[ng:−٦]]', '٣٧٫٥'],
        correctIndex: 2,
        solution: '[[mx:٢|١|٢]] = [[fr:٥|٢]] ⟸ −[[fr:٥|٢]] س = ١٥ ⟸ س = ١٥ × (−[[fr:٢|٥]]) = [[ng:−٦]].',
      },
      {
        id: 'eq-q06',
        text: 'إذا كان ٥س + ٣ = ٢٢ فإن [[rt:٥س + ٦]] = ..........',
        options: ['٥', '٦', '١٩', '٢٥'],
        correctIndex: 0,
        solution: '٥س + ٦ = (٥س + ٣) + ٣ = ٢٢ + ٣ = ٢٥ ⟸ [[rt:٢٥]] = ٥.',
      },
      {
        id: 'eq-q07',
        text: 'إذا كان س = [[fr:٥|٣]] فإن س[[sup:[[ng:−٢]]]] = ..........',
        options: ['[[fr:٣|٥]]', '[[fr:٥|٣]]', '[[fr:٢٥|٩]]', '[[fr:٩|٢٥]]'],
        correctIndex: 3,
        solution: 'س[[sup:[[ng:−٢]]]] = ([[fr:٣|٥]])[[sup:٢]] = [[fr:٩|٢٥]].',
      },
      {
        id: 'eq-q08',
        text: 'عدد إذا ضُرب في ٣ ثم جُمع على الناتج ٦ ثم ضُرب في ٢ ثم طُرح منه ١٠ ثم قُسم الناتج على ٤ كان الناتج ٥ ، فما هو العدد؟',
        options: ['٢', '٣', '٤', '٥'],
        correctIndex: 1,
        solution: 'الحل بالعكس: ٥ × ٤ = ٢٠ ← ٢٠ + ١٠ = ٣٠ ← ٣٠ ÷ ٢ = ١٥ ← ١٥ − ٦ = ٩ ← ٩ ÷ ٣ = ٣.',
      },
      {
        id: 'eq-q09',
        text: 'إذا كان س = [[nrt:٣|[[rt:ب[[sup:١٢]]]]]] ، أوجد قيمة ب بدلالة س',
        options: ['س[[sup:٢]]', '[[nrt:٣|س]]', '[[rt:س]]', 'س[[sup:٣]]'],
        correctIndex: 2,
        solution: '[[nrt:٣|[[rt:ب[[sup:١٢]]]]]] = ب[[sup:٢]] (لأن ١٢ ÷ ٢ ÷ ٣ = ٢) ⟸ س = ب[[sup:٢]] ⟸ ب = [[rt:س]].',
      },
      {
        id: 'eq-q10',
        text: 'إذا كان س[[sup:[[ng:−٢]]]] = [[fr:١|٢٥]] فإن س = ..........',
        options: ['[[ng:±٥]]', '٥', '[[fr:١|٥]]', '[[ng:±[[fr:١|٥]]]]'],
        correctIndex: 0,
        solution: 'س[[sup:[[ng:−٢]]]] = [[fr:١|٢٥]] ⟸ س[[sup:٢]] = ٢٥ ⟸ س = ±٥.',
      },
      {
        id: 'eq-q11',
        text: 'إذا كان س[[sup:٢]] = ٤٩ ، س عدد موجب، فإن قيمة المقدار (س + [[rt:س]]) (س − [[rt:س]]) = ..........',
        options: ['٧', '٤٩', '٥٦', '٤٢'],
        correctIndex: 3,
        solution: '(س + [[rt:س]])(س − [[rt:س]]) = س[[sup:٢]] − س. وبما أن س[[sup:٢]] = ٤٩ و س موجب فإن س = ٧، إذن المقدار = ٤٩ − ٧ = ٤٢.',
      },
      {
        id: 'eq-q12',
        text: 'إذا كان س[[sup:٣]] = ٥١٢ ، ما قيمة س؟',
        options: ['٧', '٨', '٩', '٦٤'],
        correctIndex: 1,
        solution: '٨ × ٨ × ٨ = ٥١٢ ⟸ س = ٨ (بالتجريب).',
      },
      {
        id: 'eq-q13',
        text: 'ثلاثة أعداد صحيحة موجبة متتالية حاصل ضربها ٧٢٠ ، فما هو أصغر عدد؟',
        options: ['٦', '٧', '٨', '٩'],
        correctIndex: 2,
        solution: 'بالتجريب: ٨ × ٩ × ١٠ = ٧٢٠ ، فأصغر عدد هو ٨.',
      },
      {
        id: 'eq-q14',
        text: 'ثلاثة أعداد زوجية ومتتالية مجموعها ٦٦ ، فما أصغر عدد منها؟',
        options: ['٢٠', '٢٢', '٢٤', '٢٦'],
        correctIndex: 0,
        solution: 'نفرض الأعداد: س ، س + ٢ ، س + ٤ ⟸ ٣س + ٦ = ٦٦ ⟸ س = ٢٠ (والأعداد: ٢٠ ، ٢٢ ، ٢٤).',
      },
      {
        id: 'eq-q15',
        text: 'عدد إذا أضفت إليه نصفه وربعه أصبح ٢٨ ، فإن العدد هو؟',
        options: ['٨', '١٢', '١٤', '١٦'],
        correctIndex: 3,
        solution: 'س + [[fr:١|٢]] س + [[fr:١|٤]] س = [[fr:٧|٤]] س = ٢٨ ⟸ س = ٢٨ × [[fr:٤|٧]] = ١٦.',
      },
      {
        id: 'eq-q16',
        text: 'اشترى رجل ٣ ساعات، سعر الثانية ثلث سعر الأولى وسعر الثالثة سدس سعر الأولى ، ودفع ٩٠٠ ريال ، فكم سعر الساعة الأولى؟',
        options: ['٥٠٠', '٦٠٠', '٧٠٠', '٨٠٠'],
        correctIndex: 1,
        solution: 'س + [[fr:١|٣]] س + [[fr:١|٦]] س = [[fr:٣|٢]] س = ٩٠٠ ⟸ س = ٩٠٠ × [[fr:٢|٣]] = ٦٠٠ ريال.',
      },
      {
        id: 'eq-q17',
        text: 'إذا كانت س من الأعداد الصحيحة الموجبة ، ١٦ أصغر من س[[sup:٢]] و ٥س أصغر من ٢٨ فما قيمة س؟',
        options: ['٥', '٤', '٣', '٦'],
        correctIndex: 0,
        solution: 'س[[sup:٢]] > ١٦ ⟸ س > ٤ ، و ٥س < ٢٨ ⟸ س < ٥٫٦ ⟸ العدد الصحيح الوحيد هو س = ٥.',
      },
      {
        id: 'eq-q18',
        text: 'إذا كان [[fr:س|٥]] + [[fr:ص|٥]] = ٢٠ فإن القيم الممكنة لـ س ، ص هي؟',
        options: ['س = ٤٠ ، ص = ٥٠', 'س = ٦٠ ، ص = ٥٠', 'س = ٧٠ ، ص = ٣٠', 'س = ٢٠ ، ص = ٦٠'],
        correctIndex: 2,
        solution: '[[fr:س + ص|٥]] = ٢٠ ⟸ س + ص = ١٠٠ ، والمجموع ١٠٠ في الاختيار (س = ٧٠ ، ص = ٣٠) فقط.',
      },
      {
        id: 'eq-q19',
        text: 'إذا كان ١ + ٢ + ٣ + ٤ + ٥ + ٦ + س = ٢١ + ٢٢ + ٢٣ + ٢٤ + ٢٥ + ٢٦ ، أوجد قيمة س؟',
        options: ['٩٠', '١٠٥', '١٤١', '١٢٠'],
        correctIndex: 3,
        solution: 'كل حد في الطرف الأيمن أكبر من نظيره في الطرف الأيسر بمقدار ٢٠ ، وعدد الحدود ٦ ⟸ س = ٦ × ٢٠ = ١٢٠.',
      },
      {
        id: 'eq-q20',
        text: 'شخص يقضي ثلث يومه في العمل وسدس يومه في الرياضة وثمن يومه في القراءة ، فكم ساعة قضى فيهم جميعاً؟',
        options: ['١٤', '١٥', '١٦', '١٧'],
        correctIndex: 1,
        solution: 'اليوم ٢٤ ساعة: [[fr:١|٣]] × ٢٤ = ٨ ، [[fr:١|٦]] × ٢٤ = ٤ ، [[fr:١|٨]] × ٢٤ = ٣ ⟸ ٨ + ٤ + ٣ = ١٥ ساعة.',
      },
    ],
  };
}

export function buildSeedExams(): Exam[] {
  const qaCreatedAt = '2027-01-01T12:00:00.000Z';
  return [
    buildSeedExam(),
    {
      id: 'qa-final-1',
      slug: 'qa-final',
      title: 'QA Final Exam',
      description: 'Helwan University — 40 MCQ + 6 written questions (model answers shown after submit)',
      direction: 'ltr',
      durationMinutes: 90,
      isActive: true,
      showSolutions: true,
      createdAt: '2027-01-01T12:03:00.000Z',
      updatedAt: qaCreatedAt,
      questions: qaFinalQuestions as Question[],
    },
    {
      id: 'qa-mcq-bank-1',
      slug: 'qa-mcq',
      title: 'QA MCQ Practice',
      description: '345 multiple-choice questions across Lectures 1–8 and Sections 1–7',
      direction: 'ltr',
      durationMinutes: 180,
      isActive: true,
      showSolutions: true,
      createdAt: '2027-01-01T12:02:00.000Z',
      updatedAt: qaCreatedAt,
      questions: qaMcqQuestions as Question[],
    },
    {
      id: 'qa-written-1',
      slug: 'qa-written',
      title: 'QA Written Practice',
      description: '22 written section problems (138 marks) with code snippets and model answers',
      direction: 'ltr',
      durationMinutes: 120,
      isActive: true,
      showSolutions: true,
      createdAt: '2027-01-01T12:01:00.000Z',
      updatedAt: qaCreatedAt,
      questions: qaWrittenQuestions as Question[],
    },
  ];
}
